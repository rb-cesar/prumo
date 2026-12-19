/** Envelope (doc/business-rules/finances.md, BR-F01). */

import { positiveCentsSchema, requiredTextSchema } from "@prumo/shared/schemas/_schema.base";
import { z } from "zod";

/** O gasto do mês vem dos lançamentos, nunca é guardado no envelope. */
export const envelopeSchema = z.object({
  id: z.string(),
  name: requiredTextSchema("name-required"),
  /** Valor mensal do envelope. */
  budgetInCents: positiveCentsSchema("invalid-amount"),
  /** Fixo (aluguel) ou do dia a dia (mercado); só o do dia a dia entra no "pode gastar hoje". */
  isFixed: z.boolean(),
});

export type Envelope = Readonly<z.output<typeof envelopeSchema>>;

/** A linha do banco como entrada não confiável: confere o formato e depois o envelope. */
export const envelopeRowSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    budget_in_cents: z.number().int(),
    is_fixed: z.union([z.literal(0), z.literal(1)]),
  })
  .transform((row) => ({
    id: row.id,
    name: row.name,
    budgetInCents: row.budget_in_cents,
    isFixed: row.is_fixed === 1,
  }))
  .pipe(envelopeSchema);
