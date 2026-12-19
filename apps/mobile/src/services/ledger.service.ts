import { monthOf } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "../schemas/envelope.schema";
import type { Transaction, TransactionKind } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";

/** Em "perto do limite" a partir de 85% do valor gasto. */
const NEAR_LIMIT_PERCENT = 85;

export type EnvelopeStatus = "ok" | "near-limit" | "over-budget";

/**
 * Os recortes e as contas sobre os lançamentos (doc/business-rules/finances.md, BR-F04, BR-F05 e
 * BR-F09). Cada recorte devolve outra lista, na ordem em que os lançamentos foram dados.
 */
export class LedgerService extends ServiceBase {
  // ------------------------------------------------------------ recortes

  inMonth(transactions: readonly Transaction[], month: string): Transaction[] {
    return transactions.filter((transaction) => monthOf(transaction.date) === month);
  }

  ofKind(transactions: readonly Transaction[], kind: TransactionKind): Transaction[] {
    return transactions.filter((transaction) => transaction.kind === kind);
  }

  ofEnvelope(transactions: readonly Transaction[], envelopeId: string): Transaction[] {
    return this.ofEnvelopes(transactions, [envelopeId]);
  }

  /** Só os lançamentos dos envelopes dados (por exemplo, os do dia a dia). */
  ofEnvelopes(transactions: readonly Transaction[], envelopeIds: readonly string[]): Transaction[] {
    return transactions.filter(
      (transaction) =>
        transaction.envelopeId !== null && envelopeIds.includes(transaction.envelopeId),
    );
  }

  /** Só o que caiu entre os dois dias, contando os próprios dias. */
  between(transactions: readonly Transaction[], firstDay: string, lastDay: string): Transaction[] {
    return transactions.filter(
      (transaction) => transaction.date >= firstDay && transaction.date <= lastDay,
    );
  }

  // ------------------------------------------------------------ contas

  totalInCents(transactions: readonly Transaction[]): number {
    return transactions.reduce((total, transaction) => total + transaction.amountInCents, 0);
  }

  /** BR-F04: gasto de um envelope no mês. */
  spentInEnvelope(transactions: readonly Transaction[], envelopeId: string, month: string): number {
    const ofTheMonth = this.ofKind(this.inMonth(transactions, month), "expense");
    return this.totalInCents(this.ofEnvelope(ofTheMonth, envelopeId));
  }

  /** BR-F05: saldo inicial mais tudo que entrou, menos tudo que saiu e foi guardado, sem reiniciar por mês. */
  accountBalanceInCents(
    transactions: readonly Transaction[],
    openingBalanceInCents: number,
  ): number {
    const totalOf = (kind: TransactionKind) => this.totalInCents(this.ofKind(transactions, kind));
    return openingBalanceInCents + totalOf("income") - totalOf("expense") - totalOf("saving");
  }

  // ------------------------------------------------------------ envelope

  /** Quanto ainda cabe no envelope; negativo quando estourou. */
  remainingInEnvelope(envelope: Envelope, spentInCents: number): number {
    return envelope.budgetInCents - spentInCents;
  }

  /** BR-F04: estourado só quando passa do valor; gastar exatamente o valor é "perto do limite". */
  envelopeStatus(envelope: Envelope, spentInCents: number): EnvelopeStatus {
    if (spentInCents > envelope.budgetInCents) return "over-budget";
    if (spentInCents * 100 >= envelope.budgetInCents * NEAR_LIMIT_PERCENT) return "near-limit";
    return "ok";
  }
}
