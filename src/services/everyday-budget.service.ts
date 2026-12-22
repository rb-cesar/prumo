import { daysInMonth, monthOf, parseIsoDate } from "../helpers/iso-date";
import type { Envelope } from "../schemas/envelope.schema";
import { ServiceBase } from "./_service.base";
import { type LedgerEntry, LedgerService } from "./ledger.service";

/** O orçamento do dia a dia num dado dia. */
export type EverydayBudget = Readonly<{
  budgetInCents: number;
  spentInCents: number;
  /** Negativo quando o dia a dia já passou do orçamento. */
  remainingInCents: number;
  /** Conta o dia de hoje. */
  daysLeftInMonth: number;
  /** Falso quando o dia a dia já gastou tudo (restante zero ou negativo). */
  hasRoomToSpend: boolean;
  /** Arredondado para baixo, em centavos; nunca negativo. */
  allowancePerDayInCents: number;
}>;

/** BR-F06 a BR-F08: os envelopes que não são fixos, somados, e quanto dá para gastar hoje. */
export class EverydayBudgetService extends ServiceBase {
  private readonly ledgerService: LedgerService;

  constructor(ledgerService = new LedgerService()) {
    super();
    this.ledgerService = ledgerService;
  }

  of(
    envelopes: readonly Envelope[],
    entries: readonly LedgerEntry[],
    today: string,
  ): EverydayBudget {
    const month = monthOf(today);
    const everydayEnvelopes = envelopes.filter((envelope) => !envelope.isFixed);
    const budgetInCents = everydayEnvelopes.reduce(
      (total, envelope) => total + envelope.budgetInCents,
      0,
    );
    const spentInCents = everydayEnvelopes.reduce(
      (total, envelope) => total + this.ledgerService.spentInEnvelope(entries, envelope.id, month),
      0,
    );
    const remainingInCents = budgetInCents - spentInCents;
    // No último dia do mês, falta 1.
    const daysLeftInMonth = daysInMonth(today) - parseIsoDate(today).getUTCDate() + 1;
    const hasRoomToSpend = remainingInCents > 0;
    return {
      budgetInCents,
      spentInCents,
      remainingInCents,
      daysLeftInMonth,
      hasRoomToSpend,
      allowancePerDayInCents: hasRoomToSpend ? Math.floor(remainingInCents / daysLeftInMonth) : 0,
    };
  }
}
