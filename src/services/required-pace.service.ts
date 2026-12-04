import { ServiceBase } from "./_service.base";

/** Daqui para a frente o ritmo é por mês; antes disso, por semana (BR-M04). */
const DAYS_FROM_WHICH_PACE_IS_MONTHLY = 60;
const TENTHS_OF_DAY_IN_A_MONTH = 304;
const CENTS_IN_A_REAL = 100;

export type PaceSuggestion = { period: "week" | "month"; amountInCents: number };

/**
 * Quanto guardar por semana ou por mês para chegar ao alvo no prazo (BR-M04). As contas usam só
 * inteiros: a divisão de números inteiros que dá exato não sobra centavo.
 */
export class RequiredPaceService extends ServiceBase {
  /** `null` quando já não falta nada. */
  suggestionFor(remainingInCents: number, daysLeft: number): PaceSuggestion | null {
    if (remainingInCents === 0) return null;
    const days = Math.max(0, daysLeft);
    if (days < DAYS_FROM_WHICH_PACE_IS_MONTHLY) {
      const amountInCents = this.wholeReaisUp(this.perWeekInCents(remainingInCents, days));
      return { period: "week", amountInCents };
    }
    const amountInCents = this.wholeReaisUp(this.perMonthInCents(remainingInCents, days));
    return { period: "month", amountInCents };
  }

  private perWeekInCents(remainingInCents: number, days: number): number {
    const daysCountedAsOneWeekAtLeast = Math.max(7, days);
    return (remainingInCents * 7) / daysCountedAsOneWeekAtLeast;
  }

  private perMonthInCents(remainingInCents: number, days: number): number {
    const monthsLeft = Math.max(1, Math.ceil((days * 10) / TENTHS_OF_DAY_IN_A_MONTH));
    return remainingInCents / monthsLeft;
  }

  /** Arredonda para cima, em reais inteiros, para que seguir o ritmo chegue ao alvo. */
  private wholeReaisUp(amountInCents: number): number {
    return Math.ceil(amountInCents / CENTS_IN_A_REAL) * CENTS_IN_A_REAL;
  }
}
