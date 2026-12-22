import { monthName } from "@prumo/shared/helpers/day-labels";
import { parseIsoDate } from "@prumo/shared/helpers/iso-date";
import { Money } from "@prumo/shared/helpers/money";
import type { FinanceResponse } from "@prumo/shared/schemas/finance.schema";
import type { GoalFocus } from "@prumo/shared/schemas/goal.schema";
import type { ListedTask, TaskBoardResponse } from "@prumo/shared/schemas/task.schema";
import {
  type AllowanceHeroView,
  allowanceHeroMapper,
} from "@/app/pages/today/components/allowance-hero";
import { type CycleCardView, cycleCardMapper } from "@/app/pages/today/components/cycle-card";
import {
  type FocusGoalView,
  focusGoalCardMapper,
} from "@/app/pages/today/components/focus-goal-card";
import { type TaskChipView, type TaskMoneyView, taskMapper } from "@/app/shared/task.mapper";

/** A linha de "Para hoje": a tarefa com círculo para concluir. */
export type FocusRowView = {
  id: string;
  title: string;
  stage: ListedTask["stage"];
  chips: TaskChipView[];
  money: TaskMoneyView | null;
};

/** A linha de "Próximos 7 dias": só leitura. */
export type UpcomingRowView = {
  id: string;
  title: string;
  dayText: string;
  /** Com sinal "+" nas entradas; `null` quando a tarefa não tem valor. */
  amountText: string | null;
  direction: "expense" | "income" | null;
};

/** O resumo do ciclo, em cima das perguntas da revisão (BR-H06). */
export type ReviewSummaryView = {
  cycleLabel: string;
  doneText: string;
  spendingText: string;
  savedText: string;
};

export type TodayPageView = {
  /** "13 de novembro" */
  dateText: string;
  hero: AllowanceHeroView;
  stats: { accountBalanceText: string; dueSoonText: string; savedText: string };
  focusRows: FocusRowView[];
  cycle: CycleCardView;
  upcomingRows: UpcomingRowView[];
  focusGoal: FocusGoalView;
  reviewSummary: ReviewSummaryView;
};

export type TodayData = {
  board: TaskBoardResponse;
  finances: FinanceResponse;
  goalFocus: GoalFocus;
  isReviewed: boolean;
};

function toFocusRow(task: ListedTask, today: string): FocusRowView {
  return {
    id: task.id,
    title: task.title,
    stage: task.stage,
    chips: taskMapper.toChips(task, today),
    money: taskMapper.toMoneyView(task),
  };
}

function toUpcomingRow(task: ListedTask, today: string): UpcomingRowView {
  const money = taskMapper.toMoneyView(task);
  const sign = money?.direction === "income" ? "+" : "";
  return {
    id: task.id,
    title: task.title,
    dayText: taskMapper.toDueText(task, today) ?? "",
    amountText: money === null ? null : `${sign}${money.amountText}`,
    direction: money?.direction ?? null,
  };
}

/** As tarefas destes ids, na ordem deles. */
function tasksOf(board: TaskBoardResponse, ids: readonly string[]): ListedTask[] {
  return ids.flatMap((id) => board.tasks.find((task) => task.id === id) ?? []);
}

function toView({ board, finances, goalFocus, isReviewed }: TodayData): TodayPageView {
  const { today, agenda } = board;
  const savedText = Money.ofCents(finances.savedInCents).formatWhole();
  const cycle = cycleCardMapper.toView(board.cycle, finances.week, isReviewed);
  const { spentText, planText } = cycle.weeklySpending;
  return {
    dateText: `${parseIsoDate(today).getUTCDate()} de ${monthName(today)}`,
    hero: allowanceHeroMapper.toView(finances.everyday, finances.pace),
    stats: {
      // Sem saldo inicial não há saldo a mostrar (BR-F05): a tela de finanças é que pede.
      accountBalanceText: finances.needsOpeningBalance
        ? "—"
        : Money.ofCents(finances.accountBalanceInCents).formatWhole(),
      dueSoonText: Money.ofCents(agenda.amountDueSoonInCents).formatWhole(),
      savedText,
    },
    focusRows: tasksOf(board, agenda.focusTaskIds).map((task) => toFocusRow(task, today)),
    cycle,
    upcomingRows: tasksOf(board, agenda.upcomingTaskIds).map((task) => toUpcomingRow(task, today)),
    focusGoal: focusGoalCardMapper.toView(goalFocus),
    reviewSummary: {
      cycleLabel: cycle.cycleLabel,
      doneText: cycle.summaryText,
      spendingText: `${spentText} de ${planText}`,
      savedText,
    },
  };
}

export const todayPageMapper = { toView };
