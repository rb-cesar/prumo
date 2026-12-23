/* De onde vem o valor de um campo de uma Action: do que chegou do Node anterior, ou escrito nela. */

import { z } from "zod";
import type { FlowData } from "./data.ts";

export const valueSourceSchema = z.discriminatedUnion("from", [
  z.object({ from: z.literal("field"), name: z.string() }),
  z.object({ from: z.literal("fixed"), value: z.union([z.string(), z.number()]) }),
]);
export type ValueSource = z.output<typeof valueSourceSchema>;

export const resolveValue = (source: ValueSource, input: FlowData) =>
  source.from === "fixed" ? source.value : (input[source.name] ?? null);
