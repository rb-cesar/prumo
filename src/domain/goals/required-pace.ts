/** Daqui para a frente o ritmo é por mês; antes disso, por semana (BR-M04). */
const DAYS_FROM_WHICH_PACE_IS_MONTHLY = 60;
const TENTHS_OF_DAY_IN_A_MONTH = 304;
const CENTS_IN_A_REAL = 100;

export type PaceSuggestion = { period: "week" | "month"; amountInCents: number };

/**
 * Quanto guardar por semana ou por mês para chegar ao alvo no prazo (BR-M04). Imutável.
 * As contas usam só inteiros: a divisão de números inteiros que dá exato não sobra centavo.
 */
export class RequiredPace {
  private readonly remainingInCents: number;
  private readonly daysLeft: number;

  constructor(remainingInCents: number, daysLeft: number) {
    this.remainingInCents = remainingInCents;
    this.daysLeft = Math.max(0, daysLeft);
  }

  /** `null` quando já não falta nada. */
  get suggestion(): PaceSuggestion | null {
    if (this.remainingInCents === 0) return null;
    if (this.daysLeft < DAYS_FROM_WHICH_PACE_IS_MONTHLY) {
      return { period: "week", amountInCents: this.wholeReaisUp(this.perWeekInCents()) };
    }
    return { period: "month", amountInCents: this.wholeReaisUp(this.perMonthInCents()) };
  }

  private perWeekInCents(): number {
    const daysCountedAsOneWeekAtLeast = Math.max(7, this.daysLeft);
    return (this.remainingInCents * 7) / daysCountedAsOneWeekAtLeast;
  }

  private perMonthInCents(): number {
    const monthsLeft = Math.max(1, Math.ceil((this.daysLeft * 10) / TENTHS_OF_DAY_IN_A_MONTH));
    return this.remainingInCents / monthsLeft;
  }

  /** Arredonda para cima, em reais inteiros, para que seguir o ritmo chegue ao alvo. */
  private wholeReaisUp(amountInCents: number): number {
    return Math.ceil(amountInCents / CENTS_IN_A_REAL) * CENTS_IN_A_REAL;
  }
}
