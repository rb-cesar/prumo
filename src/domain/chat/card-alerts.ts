import { monthOf } from "../../helpers/iso-date";
import type { Envelope } from "../../schemas/envelope.schema";
import type { Transaction } from "../../schemas/transaction.schema";
import { LedgerService } from "../../services/ledger.service";

const ledgerService = new LedgerService();

/** O que as contas precisam saber do que já está gravado. */
export type PlanContext = {
  envelopes: readonly Envelope[];
  transactions: readonly Transaction[];
  /** `null` enquanto a pessoa não informou o saldo inicial: sem ele não dá para falar de saldo. */
  openingBalanceInCents: number | null;
  today: string;
};

/** "Precisa resolver": com um destes, o cartão não pode ser marcado. */
export type BlockingAlert = "missing-amount" | "missing-description" | "missing-envelope";

/** "Só atenção": a pessoa pode marcar mesmo assim. */
export type AttentionAlert =
  | { kind: "another-day" }
  | { kind: "over-budget"; envelopeName: string; totalInCents: number; budgetInCents: number }
  | { kind: "negative-balance"; balanceInCents: number }
  | { kind: "duplicate-today" };

export type AttentionKind = AttentionAlert["kind"];

export type ExpenseToCheck = {
  amountInCents: number | null;
  description: string;
  envelopeId: string | null;
  saidAnotherDay: boolean;
};

/** Um gasto marcado no plano, que conta junto com os próximos (os avisos olham o conjunto). */
export type PlannedSpending = { envelopeId: string; amountInCents: number };

/**
 * Os avisos de um cartão de gasto (chat.md, BR-C03), olhando o que está gravado e os gastos marcados
 * antes dele. Quem os gera é o código, nunca o motor. Imutável.
 */
export class CardAlerts {
  private readonly expense: ExpenseToCheck;
  private readonly markedBefore: readonly PlannedSpending[];
  private readonly context: PlanContext;

  constructor(
    expense: ExpenseToCheck,
    markedBefore: readonly PlannedSpending[],
    context: PlanContext,
  ) {
    this.expense = expense;
    this.markedBefore = markedBefore;
    this.context = context;
  }

  get blocking(): BlockingAlert[] {
    const alerts: BlockingAlert[] = [];
    if (this.expense.amountInCents === null) alerts.push("missing-amount");
    if (this.expense.description.trim() === "") alerts.push("missing-description");
    if (this.expense.envelopeId === null) alerts.push("missing-envelope");
    return alerts;
  }

  get attention(): AttentionAlert[] {
    const alerts: AttentionAlert[] = [];
    if (this.expense.saidAnotherDay) alerts.push({ kind: "another-day" });

    const { amountInCents } = this.expense;
    if (amountInCents === null) return alerts;

    const overBudget = this.overBudgetAlert();
    if (overBudget !== null) alerts.push(overBudget);
    const negativeBalance = this.negativeBalanceAlert(amountInCents);
    if (negativeBalance !== null) alerts.push(negativeBalance);
    if (this.wasAlreadySavedToday(amountInCents)) alerts.push({ kind: "duplicate-today" });
    return alerts;
  }

  /**
   * O que o envelope terá no mês com os gastos marcados antes e mais este; `null` sem valor ou sem
   * envelope.
   */
  get envelopeTotalAfterInCents(): number | null {
    const { amountInCents } = this.expense;
    const { envelope } = this;
    if (amountInCents === null || envelope === undefined) return null;

    const alreadySpent = ledgerService.spentInEnvelope(
      this.context.transactions,
      envelope.id,
      monthOf(this.context.today),
    );
    const markedInEnvelope = this.totalOf(
      this.markedBefore.filter((spending) => spending.envelopeId === envelope.id),
    );
    return alreadySpent + markedInEnvelope + amountInCents;
  }

  private get envelope(): Envelope | undefined {
    return this.context.envelopes.find((candidate) => candidate.id === this.expense.envelopeId);
  }

  private overBudgetAlert(): AttentionAlert | null {
    const { envelope } = this;
    const totalInCents = this.envelopeTotalAfterInCents;
    if (envelope === undefined || totalInCents === null) return null;
    if (ledgerService.envelopeStatus(envelope, totalInCents) !== "over-budget") return null;
    return {
      kind: "over-budget",
      envelopeName: envelope.name,
      totalInCents,
      budgetInCents: envelope.budgetInCents,
    };
  }

  private negativeBalanceAlert(amountInCents: number): AttentionAlert | null {
    const { openingBalanceInCents, transactions } = this.context;
    if (openingBalanceInCents === null) return null;
    const balanceInCents =
      ledgerService.accountBalanceInCents(transactions, openingBalanceInCents) -
      this.totalOf(this.markedBefore) -
      amountInCents;
    return balanceInCents < 0 ? { kind: "negative-balance", balanceInCents } : null;
  }

  private wasAlreadySavedToday(amountInCents: number): boolean {
    return this.context.transactions.some(
      (transaction) =>
        transaction.kind === "expense" &&
        transaction.date === this.context.today &&
        transaction.amountInCents === amountInCents &&
        transaction.envelopeId === this.expense.envelopeId,
    );
  }

  private totalOf(spendings: readonly PlannedSpending[]): number {
    return spendings.reduce((total, spending) => total + spending.amountInCents, 0);
  }
}
