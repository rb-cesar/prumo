/* O dinheiro de uma tarefa nova, a partir do que chegou ou foi escrito. */

import { fits } from "./data.ts";

export type MoneyDirection = "expense" | "income";

/** `null` se não veio valor; `"invalid"` se veio e não dá para usar. */
export function moneyOf(amount: unknown, direction: MoneyDirection) {
  if (amount === null) return null;
  const amountInCents = fits(amount, "number") ? Math.round((amount as number) * 100) : 0;
  return Number.isSafeInteger(amountInCents) && amountInCents > 0
    ? { amountInCents, direction }
    : ("invalid" as const);
}
