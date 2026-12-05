import { Money } from "../../../../helpers/money";
import type { PaceSuggestion } from "../../../../services/required-pace.service";

const PERIOD_TEXTS = { week: "por semana", month: "por mês" } as const;

/** O ritmo como o cartão da meta o escreve. */
export class PaceText {
  private readonly suggestion: PaceSuggestion | null;

  constructor(suggestion: PaceSuggestion | null) {
    this.suggestion = suggestion;
  }

  /** "R$ 70 por semana" ou "R$ 1.000 por mês"; `null` quando já não falta nada. */
  toText(): string | null {
    if (this.suggestion === null) return null;
    const amountText = Money.ofCents(this.suggestion.amountInCents).formatWhole();
    return `${amountText} ${PERIOD_TEXTS[this.suggestion.period]}`;
  }
}
