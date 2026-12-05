import {
  useCycleReviewListController,
  useSaveCycleReviewController,
} from "../../../../controllers/cycle.controller";
import { useGoalListController } from "../../../../controllers/goal.controller";
import { useTodayTasksController } from "../../../../controllers/task.controller";
import { useTaskStageChangeController } from "../../../../controllers/task-stage-change.controller";
import {
  type FinanceServices,
  useFinanceSnapshotController,
} from "../../../../controllers/transaction.controller";
import { monthName } from "../../../../helpers/day-labels";
import type { IdGenerator } from "../../../../helpers/ids";
import { monthOf, parseIsoDate } from "../../../../helpers/iso-date";
import { Money } from "../../../../helpers/money";
import type { Clock } from "../../../../infra/clock";
import type { CycleReviewRefusal } from "../../../../schemas/cycle-review.schema";
import { CycleService } from "../../../../services/cycle.service";
import type { CycleReviewService } from "../../../../services/cycle-review.service";
import type { CycleSettlementService } from "../../../../services/cycle-settlement.service";
import { EverydayBudgetService } from "../../../../services/everyday-budget.service";
import type { GoalService } from "../../../../services/goal.service";
import { LedgerService } from "../../../../services/ledger.service";
import type { TaskStageChangeService } from "../../../../services/task-stage-change.service";
import { AllowanceHero, type AllowanceHeroView } from "../views/allowance-hero";
import { CycleProgress, type CycleProgressView } from "../views/cycle-progress";
import { FocusGoal, type FocusGoalView } from "../views/focus-goal";
import { type FocusRowView, TodayAgenda, type UpcomingRowView } from "../views/today-agenda";
import { WeeklySpending, type WeeklySpendingView } from "../views/weekly-spending";

const ledgerService = new LedgerService();
const everydayBudgetService = new EverydayBudgetService(ledgerService);
const cycleService = new CycleService();

export type TodayPageDeps = FinanceServices & {
  cycleReviewService: CycleReviewService;
  cycleSettlementService: CycleSettlementService;
  goalService: GoalService;
  taskStageChangeService: TaskStageChangeService;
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

export type SaveReviewResult = { ok: true } | { ok: false; reason: CycleReviewRefusal };

export function useTodayPage({
  cycleReviewService,
  cycleSettlementService,
  goalService,
  taskStageChangeService,
  transactionService,
  envelopeService,
  openingBalanceService,
  clock,
  generateId,
}: TodayPageDeps) {
  const financeServices = { transactionService, envelopeService, openingBalanceService };
  const stageChange = useTaskStageChangeController({
    ...financeServices,
    taskStageChangeService,
    generateId,
  });
  const today = clock.today();

  const financeQuery = useFinanceSnapshotController(financeServices);
  const tasksQuery = useTodayTasksController(cycleSettlementService);
  const goalsQuery = useGoalListController(goalService);
  const reviewsQuery = useCycleReviewListController(cycleReviewService);
  const saveReview = useSaveCycleReviewController(cycleReviewService);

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
    const agenda = new TodayAgenda(settledTasks, today);
    const ofTheMonth = ledgerService.inMonth(transactions, monthOf(today));
    const savedThisMonth = ledgerService.totalInCents(ledgerService.ofKind(ofTheMonth, "saving"));
    const budget = everydayBudgetService.of(envelopes, transactions, today);
    return {
      status: "ready",
      dateText: `${parseIsoDate(today).getUTCDate()} de ${monthName(today)}`,
      hero: new AllowanceHero(budget).toView(today),
      stats: {
        // Sem saldo inicial não há saldo a mostrar (BR-F05): a tela de finanças é que pede.
        accountBalanceText:
          openingBalanceInCents === null
            ? "—"
            : Money.ofCents(
                ledgerService.accountBalanceInCents(transactions, openingBalanceInCents),
              ).formatWhole(),
        dueSoonText: agenda.dueSoonText,
        savedText: Money.ofCents(savedThisMonth).formatWhole(),
      },
      focusRows: agenda.toFocusRowViews(),
      cycle: {
        ...new CycleProgress(settledTasks, today).toView(),
        weeklySpending: new WeeklySpending(envelopes, transactions, today).toView(),
        isReviewed: reviewsQuery.data.some(
          (review) => review.cycleStart === cycleService.containing(today).start,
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
      pending: stageChange.pending,
      choose: stageChange.confirm,
      cancel: stageChange.cancel,
    },
    actions: {
      /** Tocar no círculo conclui; se a tarefa tem valor, a pergunta de lançar abre antes. */
      completeTask(taskId: string): void {
        const task = settledTasks.find((candidate) => candidate.id === taskId);
        if (task !== undefined) void stageChange.changeStage(task, "done");
      },
      /** BR-H06: revisa o ciclo de hoje; pelo menos uma resposta, e depois de salva não se edita. */
      async saveReview(form: ReviewForm): Promise<SaveReviewResult> {
        const outcome = await saveReview.mutateAsync(form);
        return outcome.ok ? { ok: true } : { ok: false, reason: outcome.reason };
      },
    },
  };
}
