/* De onde vem o valor de um campo de uma Action: do que chegou do Node anterior, ou escrito nela. */

import { z } from "zod";
import type { FlowData, FlowField, FlowFieldKind } from "./data.ts";

export const valueSourceSchema = z.discriminatedUnion("from", [
  z.object({ from: z.literal("field"), name: z.string() }),
  z.object({ from: z.literal("fixed"), value: z.union([z.string(), z.number()]) }),
]);
export type ValueSource = z.output<typeof valueSourceSchema>;

/** O valor de verdade; `null` se o campo não foi preenchido ou não veio nada. */
export function resolveValue(source: ValueSource | null, input: FlowData) {
  if (source === null) return null;
  return source.from === "fixed" ? source.value : (input[source.name] ?? null);
}

/** Se a pessoa escolheu escrever e ainda não escreveu. */
export const isBlank = (source: ValueSource | null) =>
  source?.from === "fixed" && String(source.value).trim() === "";

/** O campo que precisa chegar para este valor; nenhum, se ele foi escrito ou não é usado. */
export const fieldNeededBy = (source: ValueSource | null, kind: FlowFieldKind): FlowField[] =>
  source?.from === "field" ? [{ name: source.name, kind }] : [];
