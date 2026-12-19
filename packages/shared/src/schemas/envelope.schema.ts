/** Envelope (doc/business-rules/finances.md, BR-F01). */

import { z } from "zod";
import { positiveCentsSchema, requiredTextSchema } from "./_schema.base.ts";

/** O gasto do mês vem dos lançamentos, nunca é guardado no envelope. */
export const envelopeSchema = z.object({
  /** Um nome curto, como `groceries`. */
  id: z.string(),
  name: requiredTextSchema("name-required"),
  /** Valor mensal do envelope. */
  budgetInCents: positiveCentsSchema("invalid-amount"),
  /** Fixo (aluguel) ou do dia a dia (mercado); só o do dia a dia entra no "pode gastar hoje". */
  isFixed: z.boolean(),
});

export type Envelope = z.infer<typeof envelopeSchema>;
