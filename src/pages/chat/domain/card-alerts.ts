/** Os avisos de um cartão de gasto (chat.md, BR-C03). Quem os gera é o código, nunca o motor. */

import type { Envelope } from "../../../shared/finance/domain/envelope";
import { Ledger } from "../../../shared/finance/domain/ledger";
import { Money } from "../../../shared/finance/domain/money";
import type { Transaction } from "../../../shared/finance/domain/transaction";
import { monthOf } from "../../../shared/iso-date";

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

export function blockingAlertsOf(expense: ExpenseToCheck): BlockingAlert[] {
  const alerts: BlockingAlert[] = [];
  if (expense.amountInCents === null) alerts.push("missing-amount");
  if (expense.description.trim() === "") alerts.push("missing-description");
  if (expense.envelopeId === null) alerts.push("missing-envelope");
  return alerts;
}

/** O que o envelope terá no mês com os gastos marcados antes e mais este. */
export function envelopeTotalAfter(
  envelopeId: string,
  amountInCents: number,
  markedBefore: readonly PlannedSpending[],
  { transactions, today }: PlanContext,
): number {
  const alreadySpent = new Ledger(transactions).spentInEnvelope(envelopeId, monthOf(today));
  const markedInEnvelope = markedBefore
    .filter((spending) => spending.envelopeId === envelopeId)
    .reduce((total, spending) => total + spending.amountInCents, 0);
  return alreadySpent + markedInEnvelope + amountInCents;
}

export function attentionAlertsOf(
  expense: ExpenseToCheck,
  markedBefore: readonly PlannedSpending[],
  context: PlanContext,
): AttentionAlert[] {
  const alerts: AttentionAlert[] = [];
  if (expense.saidAnotherDay) alerts.push({ kind: "another-day" });

  const { amountInCents, envelopeId } = expense;
  if (amountInCents === null) return alerts;

  const envelope = context.envelopes.find((candidate) => candidate.id === envelopeId);
  if (envelope !== undefined) {
    const totalInCents = envelopeTotalAfter(envelope.id, amountInCents, markedBefore, context);
    if (envelope.statusAfterSpending(totalInCents) === "over-budget") {
      alerts.push({
        kind: "over-budget",
        envelopeName: envelope.name,
        totalInCents,
        budgetInCents: envelope.budgetInCents,
      });
    }
  }

  if (context.openingBalanceInCents !== null) {
    const markedTotal = markedBefore.reduce((total, spending) => total + spending.amountInCents, 0);
    const balanceInCents =
      new Ledger(context.transactions).accountBalanceInCents(context.openingBalanceInCents) -
      markedTotal -
      amountInCents;
    if (balanceInCents < 0) alerts.push({ kind: "negative-balance", balanceInCents });
  }

  const sameExpenseAlreadyToday = context.transactions.some(
    (transaction) =>
      transaction.kind === "expense" &&
      transaction.date === context.today &&
      transaction.amountInCents === amountInCents &&
      transaction.envelopeId === envelopeId,
  );
  if (sameExpenseAlreadyToday) alerts.push({ kind: "duplicate-today" });

  return alerts;
}

export function describeBlockingAlert(alert: BlockingAlert): string {
  if (alert === "missing-amount") return "informe o valor";
  if (alert === "missing-description") return "escreva uma descrição";
  return "escolha o envelope";
}

export function describeAttentionAlert(alert: AttentionAlert): string {
  if (alert.kind === "another-day") {
    return "Você falou de outro dia, mas o gasto será gravado com a data de hoje.";
  }
  if (alert.kind === "over-budget") {
    const total = Money.ofCents(alert.totalInCents).format();
    const budget = Money.ofCents(alert.budgetInCents).format();
    return `Com este gasto, ${alert.envelopeName} vai a ${total} de ${budget}, acima do limite.`;
  }
  if (alert.kind === "negative-balance") {
    return `O saldo em conta ficaria negativo: ${Money.ofCents(alert.balanceInCents).format()}.`;
  }
  return "Já há um gasto de hoje com este valor neste envelope.";
}
