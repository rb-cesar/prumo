import { monthOf } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type {
  MonthResult,
  OverrunEnvelope,
  SavingSummary,
} from "@prumo/shared/schemas/history.schema";
import type { Transaction, TransactionKind } from "@prumo/shared/schemas/transaction.schema";
import type { LedgerService } from "./ledger.service.ts";

/** BR-H01 */
const MONTHS_SHOWN = 6;
/** BR-H02 */
const MIN_CLOSED_MONTHS_FOR_SUMMARY = 2;
/** BR-H02 */
const MIN_MONTHS_OVER_BUDGET_TO_POINT_OUT = 3;

function nextMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number) as [number, number];
  return monthNumber === 12
    ? `${year + 1}-01`
    : `${year}-${String(monthNumber + 1).padStart(2, "0")}`;
}

export class MonthResultsService {
  private readonly ledgerService: LedgerService;

  constructor(ledgerService: LedgerService) {
    this.ledgerService = ledgerService;
  }

  /** Do primeiro mês com lançamento até o atual, no máximo 6. */
  recent(transactions: readonly Transaction[], today: string): MonthResult[] {
    const firstDay = transactions.map((transaction) => transaction.date).sort()[0];
    if (firstDay === undefined) return [];

    const currentMonth = monthOf(today);
    const months: string[] = [];
    for (let month = monthOf(firstDay); month <= currentMonth; month = nextMonth(month)) {
      months.push(month);
    }
    return months
      .slice(-MONTHS_SHOWN)
      .map((month) => this.resultOf(transactions, month, currentMonth));
  }

  savingSummary(results: readonly MonthResult[]): SavingSummary | null {
    const closed = results.filter((result) => !result.isPartial && result.incomeInCents > 0);
    if (closed.length < MIN_CLOSED_MONTHS_FOR_SUMMARY) return null;

    const ratios = closed.map((result) => result.savedInCents / result.incomeInCents);
    const lowestRatio = Math.min(...ratios);
    return {
      closedCount: closed.length,
      averageRatio: ratios.reduce((total, ratio) => total + ratio, 0) / ratios.length,
      lowestRatio,
      worstMonth: closed[ratios.indexOf(lowestRatio)]?.month ?? "",
    };
  }

  /** Só os envelopes do dia a dia. */
  envelopeThatMostOverran(
    results: readonly MonthResult[],
    transactions: readonly Transaction[],
    envelopes: readonly Envelope[],
  ): OverrunEnvelope | null {
    let worst: OverrunEnvelope | null = null;
    for (const envelope of envelopes.filter((candidate) => !candidate.isFixed)) {
      const monthsOver = results.filter(
        ({ month }) =>
          this.ledgerService.spentInEnvelope(transactions, envelope.id, month) >
          envelope.budgetInCents,
      ).length;
      if (
        monthsOver >= MIN_MONTHS_OVER_BUDGET_TO_POINT_OUT &&
        monthsOver > (worst?.monthsOver ?? 0)
      ) {
        worst = { envelope, monthsOver };
      }
    }
    return worst;
  }

  private resultOf(
    transactions: readonly Transaction[],
    month: string,
    currentMonth: string,
  ): MonthResult {
    const ofTheMonth = this.ledgerService.inMonth(transactions, month);
    const totalOf = (kind: TransactionKind) =>
      this.ledgerService.totalInCents(this.ledgerService.ofKind(ofTheMonth, kind));
    return {
      month,
      isPartial: month === currentMonth,
      incomeInCents: totalOf("income"),
      expenseInCents: totalOf("expense"),
      savedInCents: totalOf("saving"),
    };
  }
}
