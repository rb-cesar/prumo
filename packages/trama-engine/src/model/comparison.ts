/* Comparar um dado que chegou com um valor: é o que a Condição e o filtro de uma lista fazem. */

import { z } from "zod";
import { type FlowFieldKind, fits } from "./data.ts";

export const comparisonSchema = z.enum([
  "equals",
  "differs",
  "contains",
  "greater",
  "less",
  "at-least",
  "at-most",
  "empty",
  "filled",
]);
export type Comparison = z.output<typeof comparisonSchema>;

const BOTH_ENDS = ["empty", "filled"] as const;
/** Data e hora se comparam como texto, porque são escritas do maior para o menor. */
const ORDERED = ["equals", "differs", "greater", "less", ...BOTH_ENDS] as const;

/** As comparações que fazem sentido para cada tipo de dado. */
export const COMPARISONS_BY_KIND: Record<FlowFieldKind, readonly Comparison[]> = {
  text: ["equals", "differs", "contains", ...BOTH_ENDS],
  number: ["equals", "differs", "greater", "less", "at-least", "at-most", ...BOTH_ENDS],
  date: ORDERED,
  time: ORDERED,
  list: BOTH_ENDS,
};

/** Se a comparação precisa de um segundo valor. */
export const needsOperand = (comparison: Comparison) =>
  comparison !== "empty" && comparison !== "filled";

export const isEmptyValue = (value: unknown) =>
  value === null ||
  value === undefined ||
  (typeof value === "string" && value.trim() === "") ||
  (Array.isArray(value) && value.length === 0);

/** Maiúsculas e espaços nas pontas não fazem dois textos diferentes. */
const plain = (value: unknown) =>
  typeof value === "string" ? value.trim().toLocaleLowerCase("pt-BR") : value;

function order(first: unknown, second: unknown): number {
  if (typeof first === "number") return first - Number(second);
  return String(first).localeCompare(String(second));
}

const ORDER_TESTS: Partial<Record<Comparison, (difference: number) => boolean>> = {
  greater: (difference) => difference > 0,
  less: (difference) => difference < 0,
  "at-least": (difference) => difference >= 0,
  "at-most": (difference) => difference <= 0,
};

/**
 * Se o que chegou passa na comparação. Um dado vazio só é "vazio" e "diferente de"; um dado ou um
 * valor de outro tipo devolve `null`, porque não há o que comparar.
 */
export function compare(
  received: unknown,
  comparison: Comparison,
  operand: unknown,
  kind: FlowFieldKind,
): boolean | null {
  if (comparison === "empty") return isEmptyValue(received);
  if (comparison === "filled") return !isEmptyValue(received);
  if (isEmptyValue(received)) return comparison === "differs";
  if (!fits(received, kind) || !fits(operand, kind)) return null;
  if (comparison === "equals") return plain(received) === plain(operand);
  if (comparison === "differs") return plain(received) !== plain(operand);
  if (comparison === "contains") return String(plain(received)).includes(String(plain(operand)));
  return ORDER_TESTS[comparison]?.(order(received, operand)) ?? null;
}
