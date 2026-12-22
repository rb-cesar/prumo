/* Envelopes e lançamentos de exemplo. */

import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import { today } from "./goals.ts";

export const envelope = (id: string, budgetInReais: number, isFixed = false): Envelope => ({
  id,
  name: id,
  budgetInCents: budgetInReais * 100,
  isFixed,
});

export const housing = envelope("housing", 2200, true);
export const groceries = envelope("groceries", 1100);
export const leisure = envelope("leisure", 400);

const transaction = (
  kind: Transaction["kind"],
  description: string,
  envelopeId: string | null,
  amountInCents: number,
  date: string,
): Transaction => ({
  id: crypto.randomUUID(),
  kind,
  description,
  amountInCents,
  date,
  envelopeId,
  goalId: null,
  taskId: null,
});

export const expense = (
  description: string,
  envelopeId: string,
  amountInCents: number,
  date = today,
) => transaction("expense", description, envelopeId, amountInCents, date);

export const income = (description: string, amountInCents: number, date = today) =>
  transaction("income", description, null, amountInCents, date);

export const saving = (description: string, amountInCents: number, date = today) =>
  transaction("saving", description, null, amountInCents, date);
