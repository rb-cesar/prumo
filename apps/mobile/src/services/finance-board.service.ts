import { monthOf } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "../schemas/envelope.schema";
import type { Transaction, TransactionKind } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";
import {
  type EverydayBudget,
  EverydayBudgetService,
  type SpendingPace,
} from "./everyday-budget.service";
import { type EnvelopeStatus, LedgerService } from "./ledger.service";
import { WeeklyPlanService, type WeekSpending } from "./weekly-plan.service";

/** Um envelope no mês. */
export type EnvelopeSummary = Readonly<{
  envelope: Envelope;
  spentInCents: number;
  /** Negativo quando estourou. */
  remainingInCents: number;
  status: EnvelopeStatus;
}>;

/** As finanças prontas para a tela. */
export type FinanceBoard = Readonly<{
  today: string;
  /** O que entrou, saiu e foi guardado no mês de hoje. */
  incomeInCents: number;
  expenseInCents: number;
  savedInCents: number;
  /** BR-F05: sem saldo inicial, conta como se fosse zero. */
  accountBalanceInCents: number;
  /** A pessoa ainda não informou o saldo inicial. */
  needsOpeningBalance: boolean;
  envelopes: EnvelopeSummary[];
  /** BR-F06 a BR-F08: quanto dá para gastar hoje e o ritmo do mês. */
  everyday: EverydayBudget;
  pace: SpendingPace;
  week: WeekSpending;
  /** Do mais novo para o mais antigo, só os do envelope escolhido quando há um. */
  transactions: Transaction[];
}>;

/** Onde estão os dados das finanças. */
export type FinanceRecords = {
  envelopes: readonly Envelope[];
  transactions: readonly Transaction[];
  openingBalanceInCents: number | null;
};

/** BR-F04, BR-F05 e BR-F09: o resumo do mês, os envelopes e a lista de lançamentos. */
export class FinanceBoardService extends ServiceBase {
  private readonly ledgerService: LedgerService;

  private readonly everydayBudgetService: EverydayBudgetService;
  private readonly weeklyPlanService: WeeklyPlanService;

  constructor(
    ledgerService = new LedgerService(),
    everydayBudgetService = new EverydayBudgetService(),
    weeklyPlanService = new WeeklyPlanService(),
  ) {
    super();
    this.ledgerService = ledgerService;
    this.everydayBudgetService = everydayBudgetService;
    this.weeklyPlanService = weeklyPlanService;
  }

  boardOf(records: FinanceRecords, today: string, envelopeFilterId: string | null): FinanceBoard {
    const { envelopes, transactions, openingBalanceInCents } = records;
    const month = monthOf(today);
    const ofTheMonth = this.ledgerService.inMonth(transactions, month);
    const totalOf = (kind: TransactionKind) =>
      this.ledgerService.totalInCents(this.ledgerService.ofKind(ofTheMonth, kind));
    const shown =
      envelopeFilterId === null
        ? transactions
        : this.ledgerService.ofEnvelope(transactions, envelopeFilterId);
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
      transactions: [...shown].sort((first, second) => second.date.localeCompare(first.date)),
    };
  }

  envelopeIn(
    envelope: Envelope,
    transactions: readonly Transaction[],
    month: string,
  ): EnvelopeSummary {
    const spentInCents = this.ledgerService.spentInEnvelope(transactions, envelope.id, month);
    return {
      envelope,
      spentInCents,
      remainingInCents: this.ledgerService.remainingInEnvelope(envelope, spentInCents),
      status: this.ledgerService.envelopeStatus(envelope, spentInCents),
    };
  }
}
