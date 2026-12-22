import { monthOf } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type {
  EnvelopeSummary,
  FinanceResponse,
  LedgerEntry,
} from "@prumo/shared/schemas/finance.schema";
import type { Task } from "@prumo/shared/schemas/task.schema";
import type { EverydayBudgetService } from "./everyday-budget.service.ts";
import type { LedgerService } from "./ledger.service.ts";

export type FinanceRecords = {
  envelopes: readonly Envelope[];
  tasks: readonly Task[];
  openingBalanceInCents: number | null;
};

/** BR-F04, BR-F05 e BR-F09 */
export class FinanceBoardService {
  private readonly ledgerService: LedgerService;
  private readonly everydayBudgetService: EverydayBudgetService;

  constructor(ledgerService: LedgerService, everydayBudgetService: EverydayBudgetService) {
    this.ledgerService = ledgerService;
    this.everydayBudgetService = everydayBudgetService;
  }

  boardOf(records: FinanceRecords, today: string): FinanceResponse {
    const { envelopes, tasks, openingBalanceInCents } = records;
    const month = monthOf(today);
    const entries = this.ledgerService.entriesOf(tasks);
    const ofTheMonth = this.ledgerService.inMonth(entries, month);
    return {
      today,
      incomeInCents: this.ledgerService.totalInCents(ofTheMonth, "income"),
      expenseInCents: this.ledgerService.totalInCents(ofTheMonth, "expense"),
      accountBalanceInCents: this.ledgerService.accountBalanceInCents(
        entries,
        openingBalanceInCents ?? 0,
      ),
      needsOpeningBalance: openingBalanceInCents === null,
      envelopes: envelopes.map((envelope) => this.envelopeIn(envelope, entries, month)),
      expenseWithoutEnvelopeInCents: this.ledgerService.totalInCents(
        ofTheMonth.filter((entry) => entry.envelopeId === null),
        "expense",
      ),
      everyday: this.everydayBudgetService.of(envelopes, entries, today),
      entries: entries.sort((first, second) => second.date.localeCompare(first.date)),
    };
  }

  private envelopeIn(
    envelope: Envelope,
    entries: readonly LedgerEntry[],
    month: string,
  ): EnvelopeSummary {
    const spentInCents = this.ledgerService.spentInEnvelope(entries, envelope.id, month);
    return {
      ...envelope,
      spentInCents,
      remainingInCents: this.ledgerService.remainingInEnvelope(envelope, spentInCents),
      status: this.ledgerService.envelopeStatus(envelope, spentInCents),
    };
  }
}
