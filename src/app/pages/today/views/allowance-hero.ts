import { Money } from "../../../../helpers/money";
import {
  type EverydayBudget,
  EverydayBudgetService,
} from "../../../../services/everyday-budget.service";

export type AllowanceHeroView = {
  allowanceText: string;
  detailText: string;
  paceCaption: string;
  /** O dia a dia está sendo gasto mais rápido do que o mês passa. */
  paceIsAhead: boolean;
  /** De 0 a 100, para a largura da barra. */
  spentPercent: number;
  /** De 0 a 100, para a posição da marca de hoje. */
  monthElapsedPercent: number;
};

const toWholePercent = (ratio: number) => Math.round(ratio * 100);

/** O painel "Pode gastar hoje": o valor, o que sobra e o ritmo de gasto contra o do mês. */
export class AllowanceHero {
  private readonly budget: EverydayBudget;

  constructor(budget: EverydayBudget) {
    this.budget = budget;
  }

  toView(today: string): AllowanceHeroView {
    const { budget } = this;
    const pace = new EverydayBudgetService().paceOn(budget, today);
    const spentText = `${toWholePercent(pace.spentRatio)}%`;
    const elapsedText = `${toWholePercent(pace.monthElapsedRatio)}%`;
    const daysText = `${budget.daysLeftInMonth} ${budget.daysLeftInMonth === 1 ? "dia" : "dias"}`;
    return {
      allowanceText: Money.ofCents(budget.allowancePerDayInCents).format(),
      detailText: budget.hasRoomToSpend
        ? `${Money.ofCents(budget.remainingInCents).formatWhole()} livres no dia a dia, para ${daysText} até o fim do mês.`
        : "O dia a dia já passou do orçamento deste mês. Segure os gastos ou ajuste os envelopes.",
      paceCaption: pace.isAhead
        ? `Você gastou ${spentText} do dia a dia com ${elapsedText} do mês.`
        : `No ritmo: ${spentText} gasto com ${elapsedText} do mês.`,
      paceIsAhead: pace.isAhead,
      spentPercent: Math.min(100, toWholePercent(pace.spentRatio)),
      monthElapsedPercent: toWholePercent(pace.monthElapsedRatio),
    };
  }
}
