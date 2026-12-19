import { Money } from "@prumo/shared/helpers/money";
import type { WeeklySpendingTone, WeekSpending } from "@/controllers/transaction.controller";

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

/** Quanto do dia a dia já foi gasto no ciclo de hoje, contra o plano semanal. */
export function weeklySpendingView(week: WeekSpending): WeeklySpendingView {
  return {
    spentText: Money.ofCents(week.spentInCents).formatWhole(),
    planText: Money.ofCents(week.planInCents).formatWhole(),
    fillRatio: week.fillRatio,
    tone: week.tone,
  };
}
