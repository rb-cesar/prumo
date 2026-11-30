import type { Envelope } from "../../domain/finance/envelope";
import { Money } from "../../domain/finance/money";
import type { Transaction, TransactionKind } from "../../domain/finance/transaction";

/** A linha de um lançamento, como as telas de finanças e de histórico a mostram. */
export type TransactionRowView = {
  id: string;
  kind: TransactionKind;
  description: string;
  categoryName: string;
  signedAmountText: string;
  /** Veio de uma pendência concluída. */
  isFromTask: boolean;
};

const CATEGORY_WITHOUT_ENVELOPE = {
  income: "Receita",
  saving: "Aporte em meta",
  expense: "Sem envelope",
};

export class TransactionRow {
  private readonly transaction: Transaction;

  constructor(transaction: Transaction) {
    this.transaction = transaction;
  }

  toView(envelopes: readonly Envelope[]): TransactionRowView {
    const { transaction } = this;
    const envelopeName = envelopes.find((envelope) => envelope.id === transaction.envelopeId)?.name;
    const sign = transaction.kind === "income" ? "+" : "−";
    return {
      id: transaction.id,
      kind: transaction.kind,
      description: transaction.description,
      categoryName: envelopeName ?? CATEGORY_WITHOUT_ENVELOPE[transaction.kind],
      signedAmountText: `${sign} ${Money.ofCents(transaction.amountInCents).format()}`,
      isFromTask: transaction.taskId !== null,
    };
  }
}
