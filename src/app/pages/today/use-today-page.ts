import { useState } from "react";
import { allowanceHeroView } from "@/app/pages/today/components/allowance-hero";
import { cycleProgressView, weeklySpendingView } from "@/app/pages/today/components/cycle-card";
import { focusGoalView } from "@/app/pages/today/components/focus-goal-card";
import { type TaskChipView, taskChips } from "@/app/shared/task-chips";
import { taskDueText } from "@/app/shared/task-due";
import { useServicesController } from "@/controllers/_controller.context";
import { useCycleReviewListController } from "@/controllers/cycle.controller";
import { useGoalListController } from "@/controllers/goal.controller";
import { useTodayTasksController } from "@/controllers/task.controller";
import { useTaskStageChangeController } from "@/controllers/task-stage-change.controller";
import { useFinanceSnapshotController } from "@/controllers/transaction.controller";
import { monthName } from "@/helpers/day-labels";
import { monthOf, parseIsoDate } from "@/helpers/iso-date";
import { Money } from "@/helpers/money";
import type { MoneyDirection, Task, TaskStage } from "@/schemas/task.schema";
import { AgendaService } from "@/services/agenda.service";
import { CycleService } from "@/services/cycle.service";
import { EverydayBudgetService } from "@/services/everyday-budget.service";
import { LedgerService } from "@/services/ledger.service";

const agendaService = new AgendaService();
const cycleService = new CycleService();
const ledgerService = new LedgerService();
const everydayBudgetService = new EverydayBudgetService(ledgerService);

/** A linha de "Para hoje": a tarefa com círculo para concluir. */
export type FocusRowView = {
  id: string;
  title: string;
  stage: TaskStage;
  chips: TaskChipView[];
  money: { amountText: string; label: string; direction: MoneyDirection } | null;
};

/** A linha de "Próximos 7 dias": só leitura. */
export type UpcomingRowView = {
  id: string;
  title: string;
  dayText: string;
  /** Com sinal "+" nas entradas; `null` quando a tarefa não tem valor. */
  amountText: string | null;
  direction: MoneyDirection | null;
};

function focusMoneyOf(task: Task): FocusRowView["money"] {
  if (task.money === null) return null;
  return {
    amountText: Money.ofCents(task.money.amountInCents).format(),
    label: task.money.direction === "income" ? "a receber" : "a pagar",
    direction: task.money.direction,
  };
}

function signedAmountOf(task: Task): string | null {
  if (task.money === null) return null;
  const amountText = Money.ofCents(task.money.amountInCents).format();
  return task.money.direction === "income" ? `+${amountText}` : amountText;
}

/** As linhas de "Para hoje" e dos próximos 7 dias, e o que há a pagar neles. */
export function todayAgendaView(tasks: readonly Task[], today: string) {
  const agenda = agendaService.of(tasks, today);
  return {
    focusRows: agenda.focusTasks.map(
      (task): FocusRowView => ({
        id: task.id,
        title: task.title,
        stage: task.stage,
        chips: taskChips(agendaService.dated(task, today), today),
        money: focusMoneyOf(task),
      }),
    ),
    upcomingRows: agenda.upcomingTasks.map(
      (task): UpcomingRowView => ({
        id: task.id,
        title: task.title,
        dayText: taskDueText(task, today) ?? "",
        amountText: signedAmountOf(task),
        direction: task.money?.direction ?? null,
      }),
    ),
    /** "R$ 399". */
    dueSoonText: Money.ofCents(agenda.amountDueSoonInCents).formatWhole(),
  };
}

export function useTodayPage() {
  const services = useServicesController();
  const stageChange = useTaskStageChangeController(services);
  const financeQuery = useFinanceSnapshotController(services);
  const tasksQuery = useTodayTasksController(services.cycleSettlementService);
  const goalsQuery = useGoalListController(services.goalService);
  const reviewsQuery = useCycleReviewListController(services.cycleReviewService);
  const [isReviewOpen, setIsReviewOpen] = useState(false);

  const today = services.clock.today();
  // BR-T08 e BR-H08: a leitura já devolve ao backlog o que sobrou de um ciclo que acabou e anota
  // o fechamento dele; aqui só se usa o resultado.
  const settledTasks = tasksQuery.data ?? [];

  const queries = [financeQuery, tasksQuery, goalsQuery, reviewsQuery];
  const status = queries.some((query) => query.isPending)
    ? "loading"
    : queries.some((query) => query.isError)
      ? "error"
      : "ready";

  function buildView() {
    if (
      financeQuery.data === undefined ||
      goalsQuery.data === undefined ||
      reviewsQuery.data === undefined
    ) {
      return null;
    }
    const { envelopes, transactions, openingBalanceInCents } = financeQuery.data;
    const agenda = todayAgendaView(settledTasks, today);
    const ofTheMonth = ledgerService.inMonth(transactions, monthOf(today));
    const savedThisMonth = ledgerService.totalInCents(ledgerService.ofKind(ofTheMonth, "saving"));
    const savedText = Money.ofCents(savedThisMonth).formatWhole();
    const progress = cycleProgressView(settledTasks, today);
    const weeklySpending = weeklySpendingView(envelopes, transactions, today);
    return {
      dateText: `${parseIsoDate(today).getUTCDate()} de ${monthName(today)}`,
      hero: allowanceHeroView(everydayBudgetService.of(envelopes, transactions, today), today),
      stats: {
        // Sem saldo inicial não há saldo a mostrar (BR-F05): a tela de finanças é que pede.
        accountBalanceText:
          openingBalanceInCents === null
            ? "—"
            : Money.ofCents(
                ledgerService.accountBalanceInCents(transactions, openingBalanceInCents),
              ).formatWhole(),
        dueSoonText: agenda.dueSoonText,
        savedText,
      },
      focusRows: agenda.focusRows,
      cycle: {
        ...progress,
        /** BR-H07: o gasto do dia a dia na semana contra o plano. */
        weeklySpending,
        /** BR-H06: o ciclo de hoje já tem revisão salva. */
        isReviewed: reviewsQuery.data.some(
          (review) => review.cycleStart === cycleService.containing(today).start,
        ),
      },
      upcomingRows: agenda.upcomingRows,
      focusGoal: focusGoalView(goalsQuery.data, transactions, today),
      /** O resumo do ciclo, em cima das perguntas da revisão (BR-H06). */
      reviewSummary: {
        cycleLabel: progress.cycleLabel,
        doneText: progress.summaryText,
        spendingText: `${weeklySpending.spentText} de ${weeklySpending.planText}`,
        savedText,
      },
    };
  }

  return {
    state: { status, isReviewOpen },
    /** `null` enquanto carrega ou se não carregou. */
    view: status === "ready" ? buildView() : null,
    /** A pergunta "lançar no financeiro?" quando se conclui uma tarefa com valor. */
    completion:
      stageChange.pending === null
        ? null
        : {
            pending: stageChange.pending,
            choose: stageChange.confirm,
            cancel: stageChange.cancel,
          },
    controls: {
      openReview: () => setIsReviewOpen(true),
      closeReview: () => setIsReviewOpen(false),
    },
    actions: {
      /** Tocar no círculo conclui; se a tarefa tem valor, a pergunta de lançar abre antes. */
      completeTask(taskId: string): void {
        const task = settledTasks.find((candidate) => candidate.id === taskId);
        if (task !== undefined) void stageChange.changeStage(task, "done");
      },
    },
  };
}
