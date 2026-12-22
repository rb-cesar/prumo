/** Envelope (doc/business-rules/finances.md, BR-F01). */

import { z } from "zod";
import { positiveCentsSchema, requiredTextSchema } from "./_schema.base.ts";

/** O gasto do mês não é gravado aqui, vem das tarefas fechadas. */
export const envelopeSchema = z.object({
  /** Um nome curto, como `groceries`. */
  id: z.string(),
  name: requiredTextSchema("name-required"),
  /** Valor mensal do envelope. */
  budgetInCents: positiveCentsSchema("invalid-amount"),
  /** Só os não fixos entram no "pode gastar hoje". */
  isFixed: z.boolean(),
});

export type Envelope = z.infer<typeof envelopeSchema>;
