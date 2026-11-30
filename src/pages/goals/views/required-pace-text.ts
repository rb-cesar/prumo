import { Money } from "../../../domain/finance/money";
import type { RequiredPace } from "../../../domain/goals/required-pace";

const PERIOD_TEXTS = { week: "por semana", month: "por mês" } as const;

/** O ritmo como o cartão da meta o escreve. */
export class PaceText {
  private readonly pace: RequiredPace;

  constructor(pace: RequiredPace) {
    this.pace = pace;
  }

  /** "R$ 70 por semana" ou "R$ 1.000 por mês"; `null` quando já não falta nada. */
  toText(): string | null {
    const { suggestion } = this.pace;
    if (suggestion === null) return null;
    const amountText = Money.ofCents(suggestion.amountInCents).formatWhole();
    return `${amountText} ${PERIOD_TEXTS[suggestion.period]}`;
  }
}
