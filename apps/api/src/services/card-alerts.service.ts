import { monthOf } from "@prumo/shared/helpers/iso-date";
import type { AttentionAlert, BlockingAlert, ExpenseCard } from "@prumo/shared/schemas/chat.schema";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import type { LedgerService } from "./ledger.service.ts";

/** O que as contas precisam saber do que já está gravado. */
export type PlanContext = {
  envelopes: readonly Envelope[];
  transactions: readonly Transaction[];
  /** `null` enquanto a pessoa não informou o saldo inicial: sem ele não dá para falar de saldo. */
  openingBalanceInCents: number | null;
  today: string;
};

export type ExpenseToCheck = Pick<ExpenseCard, "description" | "envelopeId" | "saidAnotherDay"> & {
  amountInCents: number | null;
};

/** Um gasto marcado no plano, que conta junto com os próximos (os avisos olham o conjunto). */
export type PlannedSpending = { envelopeId: string; amountInCents: number };

function totalOf(spendings: readonly PlannedSpending[]): number {
  return spendings.reduce((total, spending) => total + spending.amountInCents, 0);
}

/** BR-C03: olha o que está gravado e os gastos marcados antes. */
export class CardAlertsService {
  private readonly ledgerService: LedgerService;

  constructor(ledgerService: LedgerService) {
    this.ledgerService = ledgerService;
  }

  blockingOf(expense: ExpenseToCheck): BlockingAlert[] {
    const alerts: BlockingAlert[] = [];
    if (expense.amountInCents === null) alerts.push("missing-amount");
    if (expense.description.trim() === "") alerts.push("missing-description");
    if (expense.envelopeId === null) alerts.push("missing-envelope");
    return alerts;
  }

  attentionOf(
    expense: ExpenseToCheck,
    markedBefore: readonly PlannedSpending[],
    context: PlanContext,
  ): AttentionAlert[] {
    const alerts: AttentionAlert[] = [];
    if (expense.saidAnotherDay) alerts.push({ kind: "another-day" });

    const { amountInCents } = expense;
    if (amountInCents === null) return alerts;

    const overBudget = this.overBudgetAlert(expense, markedBefore, context);
    if (overBudget !== null) alerts.push(overBudget);
    const negativeBalance = this.negativeBalanceAlert(amountInCents, markedBefore, context);
    if (negativeBalance !== null) alerts.push(negativeBalance);
    if (this.wasAlreadySavedToday(expense, context)) alerts.push({ kind: "duplicate-today" });
    return alerts;
  }

  /**
   * O que o envelope terá no mês com os gastos marcados antes e mais este; `null` sem valor ou sem
   * envelope.
   */
  envelopeTotalAfterInCents(
    expense: ExpenseToCheck,
    markedBefore: readonly PlannedSpending[],
    context: PlanContext,
  ): number | null {
    const { amountInCents } = expense;
    const envelope = this.envelopeOf(expense, context);
    if (amountInCents === null || envelope === undefined) return null;

    const alreadySpent = this.ledgerService.spentInEnvelope(
      context.transactions,
      envelope.id,
      monthOf(context.today),
    );
    const markedInEnvelope = totalOf(
      markedBefore.filter((spending) => spending.envelopeId === envelope.id),
    );
    return alreadySpent + markedInEnvelope + amountInCents;
  }

  private envelopeOf(expense: ExpenseToCheck, context: PlanContext): Envelope | undefined {
    return context.envelopes.find((candidate) => candidate.id === expense.envelopeId);
  }

  private overBudgetAlert(
    expense: ExpenseToCheck,
    markedBefore: readonly PlannedSpending[],
    context: PlanContext,
  ): AttentionAlert | null {
    const envelope = this.envelopeOf(expense, context);
    const totalInCents = this.envelopeTotalAfterInCents(expense, markedBefore, context);
    if (envelope === undefined || totalInCents === null) return null;
    if (this.ledgerService.envelopeStatus(envelope, totalInCents) !== "over-budget") return null;
    return {
      kind: "over-budget",
      envelopeName: envelope.name,
      totalInCents,
      budgetInCents: envelope.budgetInCents,
    };
  }

  private negativeBalanceAlert(
    amountInCents: number,
    markedBefore: readonly PlannedSpending[],
    context: PlanContext,
  ): AttentionAlert | null {
    const { openingBalanceInCents, transactions } = context;
    if (openingBalanceInCents === null) return null;
    const balanceInCents =
      this.ledgerService.accountBalanceInCents(transactions, openingBalanceInCents) -
      totalOf(markedBefore) -
      amountInCents;
    return balanceInCents < 0 ? { kind: "negative-balance", balanceInCents } : null;
  }

  private wasAlreadySavedToday(expense: ExpenseToCheck, context: PlanContext): boolean {
    return context.transactions.some(
      (transaction) =>
        transaction.kind === "expense" &&
        transaction.date === context.today &&
        transaction.amountInCents === expense.amountInCents &&
        transaction.envelopeId === expense.envelopeId,
    );
  }
}
