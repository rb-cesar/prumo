import { monthName } from "@prumo/shared/helpers/day-labels";
import { parseIsoDate } from "@prumo/shared/helpers/iso-date";
import { Money } from "@prumo/shared/helpers/money";
import { useState } from "react";
import { allowanceHeroView } from "@/app/pages/today/components/allowance-hero";
import { cycleProgressView, weeklySpendingView } from "@/app/pages/today/components/cycle-card";
import { focusGoalCardMapper } from "@/app/pages/today/components/focus-goal-card";
import { type TaskChipView, taskChips } from "@/app/shared/task-chips";
import { taskDueText } from "@/app/shared/task-due";
import { useCycleController } from "@/controllers/cycle.controller";
import { type Agenda, useTaskController } from "@/controllers/task.controller";
import { useTaskStageChangeController } from "@/controllers/task-stage-change.controller";
import { useTransactionController } from "@/controllers/transaction.controller";
import { useGoalQueries } from "@/queries/goal.queries";
import type { MoneyDirection, Task, TaskStage } from "@/schemas/task.schema";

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
export function todayAgendaView(agenda: Agenda, today: string) {
  return {
    focusRows: agenda.focusTasks.map(
      (task): FocusRowView => ({
        id: task.id,
        title: task.title,
        stage: task.stage,
        chips: taskChips(task, today),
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
  // BR-T08 e BR-H08: a leitura das tarefas já devolve ao backlog o que sobrou de um ciclo que acabou
  // e anota o fechamento dele.
  const tasks = useTaskController();
  const money = useTransactionController();
  const goals = useGoalQueries();
  const cycles = useCycleController();
  const stageChange = useTaskStageChangeController();
  const [isReviewOpen, setIsReviewOpen] = useState(false);

  const statuses = [tasks.status, money.status, goals.status, cycles.status];
  const status = statuses.includes("loading")
    ? "loading"
    : statuses.includes("error")
      ? "error"
      : "ready";

  function buildView() {
    const { board } = money;
    const { agenda, cycleProgress } = tasks;
    if (board === null || agenda === null || cycleProgress === null || goals.list === null) {
      return null;
    }
    const { today } = board;
    const agendaView = todayAgendaView(agenda, today);
    const savedText = Money.ofCents(board.savedInCents).formatWhole();
    const progress = cycleProgressView(cycleProgress);
    const weeklySpending = weeklySpendingView(board.week);
    return {
      dateText: `${parseIsoDate(today).getUTCDate()} de ${monthName(today)}`,
      hero: allowanceHeroView(board.everyday, board.pace),
      stats: {
        // Sem saldo inicial não há saldo a mostrar (BR-F05): a tela de finanças é que pede.
        accountBalanceText: board.needsOpeningBalance
          ? "—"
          : Money.ofCents(board.accountBalanceInCents).formatWhole(),
        dueSoonText: agendaView.dueSoonText,
        savedText,
      },
      focusRows: agendaView.focusRows,
      cycle: {
        ...progress,
        /** BR-H07: o gasto do dia a dia na semana contra o plano. */
        weeklySpending,
        /** BR-H06: o ciclo de hoje já tem revisão salva. */
        isReviewed: cycles.isCurrentCycleReviewed,
      },
      upcomingRows: agendaView.upcomingRows,
      focusGoal: focusGoalCardMapper.toView(goals.list.focus),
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
        const task = tasks.agenda?.focusTasks.find((candidate) => candidate.id === taskId);
        if (task !== undefined) void stageChange.changeStage(task, "done");
      },
    },
  };
}
