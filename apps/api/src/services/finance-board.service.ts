import { monthOf } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { EnvelopeSummary, FinanceResponse } from "@prumo/shared/schemas/finance.schema";
import type { Transaction, TransactionKind } from "@prumo/shared/schemas/transaction.schema";
import type { EverydayBudgetService } from "./everyday-budget.service.ts";
import type { LedgerService } from "./ledger.service.ts";
import type { WeeklyPlanService } from "./weekly-plan.service.ts";

/** Os dados de que as contas partem. */
export type FinanceRecords = {
  envelopes: readonly Envelope[];
  transactions: readonly Transaction[];
  openingBalanceInCents: number | null;
};

/** BR-F04, BR-F05 e BR-F09: o resumo do mês, os envelopes e a lista de lançamentos. */
export class FinanceBoardService {
  private readonly ledgerService: LedgerService;

  private readonly everydayBudgetService: EverydayBudgetService;
  private readonly weeklyPlanService: WeeklyPlanService;

  constructor(
    ledgerService: LedgerService,
    everydayBudgetService: EverydayBudgetService,
    weeklyPlanService: WeeklyPlanService,
  ) {
    this.ledgerService = ledgerService;
    this.everydayBudgetService = everydayBudgetService;
    this.weeklyPlanService = weeklyPlanService;
  }

  boardOf(records: FinanceRecords, today: string): FinanceResponse {
    const { envelopes, transactions, openingBalanceInCents } = records;
    const month = monthOf(today);
    const ofTheMonth = this.ledgerService.inMonth(transactions, month);
    const totalOf = (kind: TransactionKind) =>
      this.ledgerService.totalInCents(this.ledgerService.ofKind(ofTheMonth, kind));
    const everyday = this.everydayBudgetService.of(envelopes, transactions, today);
    return {
      today,
      incomeInCents: totalOf("income"),
      expenseInCents: totalOf("expense"),
      savedInCents: totalOf("saving"),
      accountBalanceInCents: this.ledgerService.accountBalanceInCents(
        transactions,
        openingBalanceInCents ?? 0,
      ),
      needsOpeningBalance: openingBalanceInCents === null,
      envelopes: envelopes.map((envelope) => this.envelopeIn(envelope, transactions, month)),
      everyday,
      pace: this.everydayBudgetService.paceOn(everyday, today),
      week: this.weeklyPlanService.currentWeekOf(envelopes, transactions, today),
      transactions: [...transactions].sort((first, second) =>
        second.date.localeCompare(first.date),
      ),
    };
  }

  private envelopeIn(
    envelope: Envelope,
    transactions: readonly Transaction[],
    month: string,
  ): EnvelopeSummary {
    const spentInCents = this.ledgerService.spentInEnvelope(transactions, envelope.id, month);
    return {
      ...envelope,
      spentInCents,
      remainingInCents: this.ledgerService.remainingInEnvelope(envelope, spentInCents),
      status: this.ledgerService.envelopeStatus(envelope, spentInCents),
    };
  }
}
