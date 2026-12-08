import { Money } from "@/helpers/money";
import type { Envelope } from "@/schemas/envelope.schema";
import type { Transaction } from "@/schemas/transaction.schema";
import { CycleService } from "@/services/cycle.service";
import { WeeklyPlanService, type WeeklySpendingTone } from "@/services/weekly-plan.service";

const cycleService = new CycleService();
const weeklyPlanService = new WeeklyPlanService();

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
export function weeklySpendingView(
  envelopes: readonly Envelope[],
  transactions: readonly Transaction[],
  today: string,
): WeeklySpendingView {
  const cycle = cycleService.containing(today);
  const plan = weeklyPlanService.of(envelopes, cycle.start);
  const spentInCents = weeklyPlanService.spentIn(plan, transactions, cycle);
  return {
    spentText: Money.ofCents(spentInCents).formatWhole(),
    planText: Money.ofCents(plan.perWeekInCents).formatWhole(),
    fillRatio: weeklyPlanService.fillRatioFor(plan, spentInCents),
    tone: weeklyPlanService.toneFor(plan, spentInCents),
  };
}
