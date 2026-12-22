import { Money } from "@prumo/shared/helpers/money";
import type { CreateTransactionRequest } from "@prumo/shared/schemas/transaction.schema";

/** O que a pessoa preenche ao registrar um gasto ou uma receita. */
export type NewTransactionForm = {
  kind: "expense" | "income";
  amountText: string;
  description: string;
  envelopeId: string;
};

/** Um valor que não se lê vira `NaN`, e o schema o recusa. */
function toRequest(transactionId: string, form: NewTransactionForm): CreateTransactionRequest {
  const common = {
    id: transactionId,
    amountInCents: Money.parse(form.amountText)?.cents ?? Number.NaN,
    description: form.description,
  };
  return form.kind === "expense"
    ? { ...common, kind: "expense", envelopeId: form.envelopeId }
    : { ...common, kind: "income" };
}

export const addTransactionSheetMapper = { toRequest };
