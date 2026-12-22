import { Money } from "@prumo/shared/helpers/money";
import type { WeeklySpendingTone, WeekSpending } from "@prumo/shared/schemas/finance.schema";
import type { TaskBoardResponse } from "@prumo/shared/schemas/task.schema";

/** A barra "Gasto do dia a dia na semana" do cartão do ciclo (BR-H07). */
export type WeeklySpendingView = {
  /** "R$ 412". */
  spentText: string;
  /** "R$ 665". */
  planText: string;
  /** De 0 a 1, para a barra. */
  fillRatio: number;
  tone: WeeklySpendingTone;
};

export type CycleCardView = {
  /** "22 a 28 nov" */
  cycleLabel: string;
  /** "termina em 3 dias" */
  endsText: string;
  /** "2 de 5" */
  summaryText: string;
  /** De 0 a 1. */
  doneRatio: number;
  /** "40" */
  donePercentText: string;
  weeklySpending: WeeklySpendingView;
  /** BR-H06: o ciclo de hoje já tem revisão salva. */
  isReviewed: boolean;
};

function endsText(daysLeft: number): string {
  if (daysLeft === 0) return "termina hoje";
  return `termina em ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"}`;
}

/** Quanto do dia a dia já foi gasto no ciclo de hoje, contra o plano semanal. */
function toWeeklySpending(week: WeekSpending): WeeklySpendingView {
  return {
    spentText: Money.ofCents(week.spentInCents).formatWhole(),
    planText: Money.ofCents(week.planInCents).formatWhole(),
    fillRatio: week.fillRatio,
    tone: week.tone,
  };
}

/** O ciclo de hoje: o que já foi concluído, quando termina e o gasto da semana. */
function toView(
  cycle: TaskBoardResponse["cycle"],
  week: WeekSpending,
  isReviewed: boolean,
): CycleCardView {
  const { label, daysLeft, plannedCount, doneCount, doneRatio } = cycle;
  return {
    cycleLabel: label,
    endsText: endsText(daysLeft),
    summaryText: `${doneCount} de ${plannedCount}`,
    doneRatio,
    donePercentText: String(Math.round(doneRatio * 100)),
    weeklySpending: toWeeklySpending(week),
    isReviewed,
  };
}

export const cycleCardMapper = { toView };
