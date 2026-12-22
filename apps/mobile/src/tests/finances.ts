/* Finanças de exemplo, como a API as devolve. */

import type {
  EnvelopeSummary,
  FinanceResponse,
  LedgerEntry,
} from "@prumo/shared/schemas/finance.schema";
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

export function ledgerEntry(overrides: Partial<LedgerEntry> = {}): LedgerEntry {
  return {
    taskId: "task-9",
    title: "Mercado do bairro",
    direction: "expense",
    amountInCents: 14160,
    date: today,
    envelopeId: "groceries",
    ...overrides,
  };
}

/** A resposta de `GET /finances`; sem nada mudado, um mês sem nada pago nem recebido. */
export function financesOf(overrides: Partial<FinanceResponse> = {}): FinanceResponse {
  return {
    today,
    incomeInCents: 0,
    expenseInCents: 0,
    accountBalanceInCents: 0,
    needsOpeningBalance: false,
    envelopes: [housing, groceries],
    expenseWithoutEnvelopeInCents: 0,
    everyday: {
      budgetInCents: 285000,
      spentInCents: 0,
      remainingInCents: 285000,
      daysLeftInMonth: 18,
      hasRoomToSpend: true,
      allowancePerDayInCents: 15833,
    },
    entries: [],
    ...overrides,
  };
}
