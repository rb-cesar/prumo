/* Finanças de exemplo, como a API as devolve. */

import type { EnvelopeSummary, FinanceResponse } from "@prumo/shared/schemas/finance.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import { today } from "./freeze-day";

export const housing: EnvelopeSummary = {
  id: "housing",
  name: "Moradia",
  budgetInCents: 220000,
  isFixed: true,
  spentInCents: 0,
  remainingInCents: 220000,
  status: "ok",
};

export const groceries: EnvelopeSummary = {
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
  spentInCents: 0,
  remainingInCents: 110000,
  status: "ok",
};

export function transaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: "tx-1",
    kind: "expense",
    description: "Mercado do bairro",
    amountInCents: 14160,
    date: today,
    envelopeId: "groceries",
    goalId: null,
    taskId: null,
    ...overrides,
  };
}

/** A resposta de `GET /finances`; sem nada mudado, um mês sem lançamentos. */
export function financesOf(overrides: Partial<FinanceResponse> = {}): FinanceResponse {
  return {
    today,
    incomeInCents: 0,
    expenseInCents: 0,
    savedInCents: 0,
    accountBalanceInCents: 0,
    needsOpeningBalance: false,
    envelopes: [housing, groceries],
    everyday: {
      budgetInCents: 285000,
      spentInCents: 0,
      remainingInCents: 285000,
      daysLeftInMonth: 18,
      hasRoomToSpend: true,
      allowancePerDayInCents: 15833,
    },
    pace: { spentRatio: 0, monthElapsedRatio: 13 / 30, isAhead: false },
    week: { spentInCents: 0, planInCents: 66500, fillRatio: 0, tone: "ok" },
    transactions: [],
    ...overrides,
  };
}
