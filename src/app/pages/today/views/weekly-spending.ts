import { Money } from "../../../../helpers/money";
import type { Envelope } from "../../../../schemas/envelope.schema";
import type { Transaction } from "../../../../schemas/transaction.schema";
import { CycleService } from "../../../../services/cycle.service";
import {
  type WeeklyPlan,
  WeeklyPlanService,
  type WeeklySpendingTone,
} from "../../../../services/weekly-plan.service";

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

/** Quanto do dia a dia já foi gasto no ciclo de hoje, contra o plano semanal. Imutável. */
export class WeeklySpending {
  private readonly weeklyPlanService = new WeeklyPlanService();
  private readonly spentInCents: number;
  private readonly plan: WeeklyPlan;

  constructor(envelopes: readonly Envelope[], transactions: readonly Transaction[], today: string) {
    const cycle = new CycleService().containing(today);
    this.plan = this.weeklyPlanService.of(envelopes, cycle.start);
    this.spentInCents = this.weeklyPlanService.spentIn(this.plan, transactions, cycle);
  }

  toView(): WeeklySpendingView {
    return {
      spentText: Money.ofCents(this.spentInCents).formatWhole(),
      planText: Money.ofCents(this.plan.perWeekInCents).formatWhole(),
      fillRatio: this.weeklyPlanService.fillRatioFor(this.plan, this.spentInCents),
      tone: this.weeklyPlanService.toneFor(this.plan, this.spentInCents),
    };
  }
}
