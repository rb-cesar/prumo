import { monthOf } from "../../helpers/iso-date";
import type { Transaction, TransactionKind } from "./transaction";

/**
 * Os lançamentos, com as contas que se fazem sobre eles (doc/business-rules/finances.md, BR-F04,
 * BR-F05 e BR-F09). Imutável: cada filtro devolve outro `Ledger`, então dá para encadear:
 * `ledger.inMonth(month).ofKind("expense").ofEnvelope(id).totalInCents()`.
 */
export class Ledger {
  private readonly transactions: readonly Transaction[];

  constructor(transactions: readonly Transaction[]) {
    this.transactions = transactions;
  }

  /** Os lançamentos deste recorte, na ordem em que foram dados. */
  toArray(): readonly Transaction[] {
    return this.transactions;
  }

  // ------------------------------------------------------------ filtros

  inMonth(month: string): Ledger {
    return this.keeping((transaction) => monthOf(transaction.date) === month);
  }

  ofKind(kind: TransactionKind): Ledger {
    return this.keeping((transaction) => transaction.kind === kind);
  }

  ofEnvelope(envelopeId: string): Ledger {
    return this.keeping((transaction) => transaction.envelopeId === envelopeId);
  }

  /** Só os lançamentos dos envelopes dados (por exemplo, os do dia a dia). */
  ofEnvelopes(envelopeIds: readonly string[]): Ledger {
    return this.keeping(
      (transaction) =>
        transaction.envelopeId !== null && envelopeIds.includes(transaction.envelopeId),
    );
  }

  /** Só o que caiu entre os dois dias, contando os próprios dias. */
  between(firstDay: string, lastDay: string): Ledger {
    return this.keeping(
      (transaction) => transaction.date >= firstDay && transaction.date <= lastDay,
    );
  }

  // ------------------------------------------------------------ contas

  totalInCents(): number {
    return this.transactions.reduce((total, transaction) => total + transaction.amountInCents, 0);
  }

  /** BR-F04: gasto de um envelope no mês. */
  spentInEnvelope(envelopeId: string, month: string): number {
    return this.inMonth(month).ofKind("expense").ofEnvelope(envelopeId).totalInCents();
  }

  /** BR-F05: saldo inicial mais tudo que entrou, menos tudo que saiu e foi guardado, sem reiniciar por mês. */
  accountBalanceInCents(openingBalanceInCents: number): number {
    return (
      openingBalanceInCents +
      this.ofKind("income").totalInCents() -
      this.ofKind("expense").totalInCents() -
      this.ofKind("saving").totalInCents()
    );
  }

  // ------------------------------------------------------------ por dentro

  private keeping(shouldKeep: (transaction: Transaction) => boolean): Ledger {
    return new Ledger(this.transactions.filter(shouldKeep));
  }
}
