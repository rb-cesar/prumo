import { daysInMonth, monthOf, parseIsoDate } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { EverydayBudget, SpendingPace } from "@prumo/shared/schemas/finance.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import type { LedgerService } from "./ledger.service.ts";

/** BR-F06 a BR-F08: os envelopes que não são fixos, somados, e quanto dá para gastar hoje. */
export class EverydayBudgetService {
  private readonly ledgerService: LedgerService;

  constructor(ledgerService: LedgerService) {
    this.ledgerService = ledgerService;
  }

  of(
    envelopes: readonly Envelope[],
    transactions: readonly Transaction[],
    today: string,
  ): EverydayBudget {
    const month = monthOf(today);
    const everydayEnvelopes = envelopes.filter((envelope) => !envelope.isFixed);
    const budgetInCents = everydayEnvelopes.reduce(
      (total, envelope) => total + envelope.budgetInCents,
      0,
    );
    const spentInCents = everydayEnvelopes.reduce(
      (total, envelope) =>
        total + this.ledgerService.spentInEnvelope(transactions, envelope.id, month),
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

  paceOn(budget: EverydayBudget, today: string): SpendingPace {
    const spentRatio = budget.budgetInCents === 0 ? 0 : budget.spentInCents / budget.budgetInCents;
    const monthElapsedRatio = parseIsoDate(today).getUTCDate() / daysInMonth(today);
    return { spentRatio, monthElapsedRatio, isAhead: spentRatio > monthElapsedRatio };
  }
}
