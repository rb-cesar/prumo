import { monthOf } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "../schemas/envelope.schema";
import type { Transaction, TransactionKind } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";
import { LedgerService } from "./ledger.service";

/** BR-H01: os últimos 6 meses com movimento. */
const MONTHS_SHOWN = 6;
/** BR-H02: sem pelo menos 2 meses fechados com entrada, não há o que concluir deles. */
const MIN_CLOSED_MONTHS_FOR_SUMMARY = 2;
/** BR-H02: o envelope só é apontado se passou do limite em 3 ou mais meses. */
const MIN_MONTHS_OVER_BUDGET_TO_POINT_OUT = 3;

export type MonthResult = {
  /** `AAAA-MM`. */
  month: string;
  /** O mês de hoje ainda não acabou. */
  isPartial: boolean;
  incomeInCents: number;
  expenseInCents: number;
  savedInCents: number;
};

export type SavingSummary = {
  closedCount: number;
  /** A média da parte da renda guardada nos meses fechados. */
  averageRatio: number;
  lowestRatio: number;
  /** `AAAA-MM` do mês em que se guardou a menor parte. */
  worstMonth: string;
};

export type OverrunEnvelope = { envelope: Envelope; monthsOver: number };

function nextMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number) as [number, number];
  return monthNumber === 12
    ? `${year + 1}-01`
    : `${year}-${String(monthNumber + 1).padStart(2, "0")}`;
}

/** Os meses derivados dos lançamentos, e o que se tira deles (doc/business-rules/history.md, BR-H01 e BR-H02). */
export class MonthResultsService extends ServiceBase {
  private readonly ledgerService: LedgerService;

  constructor(ledgerService = new LedgerService()) {
    super();
    this.ledgerService = ledgerService;
  }

  /** Os últimos 6 meses a partir do primeiro com lançamento, do mais antigo ao atual. */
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

  /** BR-H02: só com 2 meses fechados com entrada. */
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

  /** O envelope do dia a dia que mais passou do limite, se foi em 3 ou mais meses. */
  envelopeThatMostOverran(
    results: readonly MonthResult[],
    transactions: readonly Transaction[],
    envelopes: readonly Envelope[],
  ): OverrunEnvelope | null {
    let mostOverBudget: OverrunEnvelope | null = null;
    for (const envelope of envelopes.filter((candidate) => !candidate.isFixed)) {
      const monthsOver = results.filter(
        ({ month }) =>
          this.ledgerService.spentInEnvelope(transactions, envelope.id, month) >
          envelope.budgetInCents,
      ).length;
      const beatsCurrentWorst = monthsOver > (mostOverBudget?.monthsOver ?? 0);
      if (monthsOver >= MIN_MONTHS_OVER_BUDGET_TO_POINT_OUT && beatsCurrentWorst) {
        mostOverBudget = { envelope, monthsOver };
      }
    }
    return mostOverBudget;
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
