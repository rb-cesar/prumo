import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AppActions } from "../../../actions/app-actions";
import { EverydayBudget } from "../../../domain/finance/everyday-budget";
import { Ledger } from "../../../domain/finance/ledger";
import { Money } from "../../../domain/finance/money";
import { Cycle } from "../../../domain/tasks/cycle";
import { CycleReview } from "../../../domain/tasks/cycle-review";
import {
  TaskRuleViolation,
  type TaskRuleViolationReason,
} from "../../../domain/tasks/task-rule-violation";
import type { Clock } from "../../../infra/clock";
import { type CyclesRepository, cyclesKeys } from "../../../repositories/cycles";
import { type GoalsRepository, goalsKeys } from "../../../repositories/goals";
import { type TasksRepository, tasksKeys } from "../../../repositories/tasks";
import type { TransactionsRepository } from "../../../repositories/transactions";
import { monthName } from "../../../shared/day-labels";
import { useCompleteTask } from "../../../shared/hooks/use-complete-task";
import type { IdGenerator } from "../../../shared/ids";
import { monthOf, parseIsoDate } from "../../../shared/iso-date";
import { financeSnapshotQuery } from "../../../shared/queries/finance-snapshot";
import { loadSettledTasks } from "../../../shared/queries/settle-ended-cycles";
import { AllowanceHero, type AllowanceHeroView } from "../views/allowance-hero";
import { CycleProgress, type CycleProgressView } from "../views/cycle-progress";
import { FocusGoal, type FocusGoalView } from "../views/focus-goal";
import { type FocusRowView, TodayAgenda, type UpcomingRowView } from "../views/today-agenda";
import { WeeklySpending, type WeeklySpendingView } from "../views/weekly-spending";

export type TodayPageDeps = {
  actions: AppActions;
  cycles: CyclesRepository;
  goals: GoalsRepository;
  tasks: TasksRepository;
  transactions: TransactionsRepository;
  clock: Clock;
  generateId: IdGenerator;
};

export type TodayScreenState =
  | { status: "loading" }
  | { status: "error"; reason: "data-unavailable" }
  | {
      status: "ready";
      /** "13 de novembro" */
      dateText: string;
      hero: AllowanceHeroView;
      stats: { accountBalanceText: string; dueSoonText: string; savedText: string };
      focusRows: FocusRowView[];
      cycle: CycleProgressView & {
        /** BR-H07: o gasto do dia a dia na semana contra o plano. */
        weeklySpending: WeeklySpendingView;
        /** BR-H06: o ciclo de hoje já tem revisão salva. */
        isReviewed: boolean;
      };
      upcomingRows: UpcomingRowView[];
      focusGoal: FocusGoalView;
    };

/** O que a pessoa preenche ao revisar o ciclo (BR-H06). */
export type ReviewForm = { worked: string; hindered: string; changeNext: string };

export type SaveReviewResult = { ok: true } | { ok: false; reason: TaskRuleViolationReason };

export function useTodayPage({
  cycles: cyclesRepository,
  goals: goalsRepository,
  actions: appActions,
  tasks: tasksRepository,
  transactions: transactionsRepository,
  clock,
  generateId,
}: TodayPageDeps) {
  const completeTask = useCompleteTask({
    actions: appActions,
    transactions: transactionsRepository,
    generateId,
  });
  const queryClient = useQueryClient();
  const today = clock.today();

  const financeQuery = useQuery(financeSnapshotQuery(transactionsRepository));
  const tasksQuery = useQuery({
    queryKey: tasksKeys.forToday,
    queryFn: () =>
      loadSettledTasks(
        { tasks: tasksRepository, cycles: cyclesRepository },
        Cycle.containing(clock.today()),
      ),
  });

  const goalsQuery = useQuery({
    queryKey: goalsKeys.all,
    queryFn: () => goalsRepository.listGoals(),
  });
  const reviewsQuery = useQuery({
    queryKey: cyclesKeys.reviews,
    queryFn: () => cyclesRepository.listReviews(),
  });
  const saveReview = useMutation({
    mutationFn: (review: CycleReview) => cyclesRepository.saveReview(review),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cyclesKeys.reviews }),
  });

  // BR-T08 e BR-H08: a leitura já devolve ao backlog o que sobrou de um ciclo que acabou e anota
  // o fechamento dele; aqui só se usa o resultado.
  const settledTasks = tasksQuery.data ?? [];

  const state: TodayScreenState = (() => {
    if (
      financeQuery.isPending ||
      tasksQuery.isPending ||
      goalsQuery.isPending ||
      reviewsQuery.isPending
    ) {
      return { status: "loading" } as const;
    }
    if (financeQuery.isError || tasksQuery.isError || goalsQuery.isError || reviewsQuery.isError) {
      return { status: "error", reason: "data-unavailable" } as const;
    }

    const { envelopes, transactions, openingBalanceInCents } = financeQuery.data;
    const ledger = new Ledger(transactions);
    const agenda = new TodayAgenda(settledTasks, today);
    const savedThisMonth = ledger.inMonth(monthOf(today)).ofKind("saving").totalInCents();
    return {
      status: "ready",
      dateText: `${parseIsoDate(today).getUTCDate()} de ${monthName(today)}`,
      hero: new AllowanceHero(new EverydayBudget(envelopes, ledger, today)).toView(today),
      stats: {
        // Sem saldo inicial não há saldo a mostrar (BR-F05): a tela de finanças é que pede.
        accountBalanceText:
          openingBalanceInCents === null
            ? "—"
            : Money.ofCents(ledger.accountBalanceInCents(openingBalanceInCents)).formatWhole(),
        dueSoonText: agenda.dueSoonText,
        savedText: Money.ofCents(savedThisMonth).formatWhole(),
      },
      focusRows: agenda.toFocusRowViews(),
      cycle: {
        ...new CycleProgress(settledTasks, today).toView(),
        weeklySpending: new WeeklySpending(envelopes, ledger, today).toView(),
        isReviewed: reviewsQuery.data.some(
          (review) => review.cycle.start === Cycle.containing(today).start,
        ),
      },
      upcomingRows: agenda.toUpcomingRowViews(),
      focusGoal: new FocusGoal(goalsQuery.data, transactions, today).toView(),
    } as const;
  })();

  return {
    state,
    today,
    /** A pergunta "lançar no financeiro?" quando se conclui uma tarefa com valor. */
    completion: {
      pending: completeTask.pending,
      choose: completeTask.confirm,
      cancel: completeTask.cancel,
    },
    actions: {
      /** Tocar no círculo conclui; se a tarefa tem valor, a pergunta de lançar abre antes. */
      completeTask(taskId: string): void {
        const task = settledTasks.find((candidate) => candidate.id === taskId);
        if (task !== undefined) void completeTask.changeStage(task, "done");
      },
      /** BR-H06: revisa o ciclo de hoje; pelo menos uma resposta, e depois de salva não se edita. */
      async saveReview(form: ReviewForm): Promise<SaveReviewResult> {
        try {
          const review = CycleReview.create({
            cycleStart: Cycle.containing(today).start,
            worked: form.worked,
            hindered: form.hindered,
            changeNext: form.changeNext,
            savedOn: today,
          });
          await saveReview.mutateAsync(review);
          return { ok: true };
        } catch (error) {
          if (error instanceof TaskRuleViolation) return { ok: false, reason: error.reason };
          throw error;
        }
      },
    },
  };
}
