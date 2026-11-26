/** O grupo de actions de finanças: o mapa de tipos, os executores e o cadastro. */

import type { TransactionsData } from "../../data/transactions";
import type { Clock } from "../../infra/clock";
import {
  FinanceRuleViolation,
  type FinanceRuleViolationReason,
} from "../finance/domain/finance-rule-violation";
import { Transaction } from "../finance/domain/transaction";
import { type ActionHandler, createActions } from "./create-actions";

export type CreateExpense = {
  parameters: {
    /** Quem pede escolhe o id: repetir o pedido grava o mesmo registro, não outro. */
    id: string;
    amountInCents: number;
    description: string;
    envelopeId: string | null;
  };
  output: { transactionId: string };
  reason: FinanceRuleViolationReason | "envelope-not-found";
};

export type FinanceActionMap = {
  createExpense: CreateExpense;
};

/** O compilador obriga a lista a ter todos os nomes do mapa; o teste confere o cadastro de cada um. */
const everyFinanceAction: Record<keyof FinanceActionMap, true> = { createExpense: true };
export const financeActionNames = Object.keys(everyFinanceAction) as (keyof FinanceActionMap)[];

export type FinanceActionDeps = { transactions: TransactionsData; clock: Clock };

/** Registra um gasto com a data de hoje (BR-F03). Falha de banco não vira resultado: é lançada. */
function createExpenseHandler({
  transactions,
  clock,
}: FinanceActionDeps): ActionHandler<CreateExpense> {
  return async ({ id, amountInCents, description, envelopeId }) => {
    let expense: Transaction;
    try {
      expense = Transaction.create({
        id,
        kind: "expense",
        amountInCents,
        date: clock.today(),
        description,
        envelopeId,
      });
    } catch (error) {
      if (error instanceof FinanceRuleViolation) return { ok: false, reason: error.reason };
      throw error;
    }

    const envelopes = await transactions.listEnvelopes();
    const envelopeExists = envelopes.some((envelope) => envelope.id === expense.envelopeId);
    if (!envelopeExists) return { ok: false, reason: "envelope-not-found" };

    await transactions.saveTransaction(expense);
    return { ok: true, output: { transactionId: expense.id } };
  };
}

/** O grupo já sai com todas as actions cadastradas. */
export function createFinanceActions(deps: FinanceActionDeps) {
  const financeActions = createActions<FinanceActionMap>();
  financeActions.register("createExpense", createExpenseHandler(deps));
  return financeActions;
}
