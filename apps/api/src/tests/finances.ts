import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { LedgerEntry } from "@prumo/shared/schemas/finance.schema";
import type { MoneyDirection } from "@prumo/shared/schemas/task.schema";
import { today } from "./fixed-clock.ts";

export const envelope = (id: string, budgetInReais: number, isFixed = false): Envelope => ({
  id,
  name: id,
  budgetInCents: budgetInReais * 100,
  isFixed,
});

export const housing = envelope("housing", 2200, true);
export const groceries = envelope("groceries", 1100);
export const leisure = envelope("leisure", 400);

const entry = (
  direction: MoneyDirection,
  title: string,
  envelopeId: string | null,
  amountInCents: number,
  date: string,
): LedgerEntry => ({
  taskId: crypto.randomUUID(),
  direction,
  title,
  amountInCents,
  date,
  envelopeId,
});

export const expense = (
  title: string,
  envelopeId: string | null,
  amountInCents: number,
  date = today,
) => entry("expense", title, envelopeId, amountInCents, date);

export const income = (title: string, amountInCents: number, date = today) =>
  entry("income", title, null, amountInCents, date);
