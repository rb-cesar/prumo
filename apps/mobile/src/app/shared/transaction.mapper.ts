/* A linha de um lançamento, como as telas de finanças e de histórico a mostram. */

import { Money } from "@prumo/shared/helpers/money";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { Transaction, TransactionKind } from "@prumo/shared/schemas/transaction.schema";

export type TransactionRowView = {
  id: string;
  kind: TransactionKind;
  description: string;
  categoryName: string;
  signedAmountText: string;
  /** Veio de uma tarefa concluída. */
  isFromTask: boolean;
};

const CATEGORY_WITHOUT_ENVELOPE = {
  income: "Receita",
  saving: "Aporte em meta",
  expense: "Sem envelope",
};

function toRowView(transaction: Transaction, envelopes: readonly Envelope[]): TransactionRowView {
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

export const transactionMapper = { toRowView };
