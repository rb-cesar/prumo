/** Meta de guardar (doc/business-rules/goals.md, BR-M01). */

import { z } from "zod";
import {
  isoDateSchema,
  nonNegativeCentsSchema,
  positiveCentsSchema,
  requiredTextSchema,
} from "./_schema.base";

/** O que vale para uma meta olhando só para ela, na entrada e na leitura do banco. */
export const goalSchema = z.object({
  id: z.string(),
  title: requiredTextSchema("title-required"),
  targetInCents: positiveCentsSchema("invalid-target"),
  /** Quanto a pessoa já tinha guardado ao criar a meta; os aportes somam por cima. */
  initialSavedInCents: nonNegativeCentsSchema("invalid-initial-saved"),
  /** Prazo, `AAAA-MM-DD`. */
  dueDate: isoDateSchema("invalid-due-date"),
});

/** Para criar uma meta: sem valor inicial, vale zero. */
export const newGoalSchema = goalSchema.extend({
  initialSavedInCents: goalSchema.shape.initialSavedInCents.default(0),
});

export type Goal = Readonly<z.output<typeof goalSchema>>;
export type NewGoalInput = z.input<typeof newGoalSchema>;

export type GoalHorizon = "short" | "long";

/** Por que um pedido sobre metas é recusado: a tela traduz o motivo em texto. */
export type GoalRefusal =
  | "title-required"
  | "invalid-target"
  | "invalid-initial-saved"
  | "invalid-due-date"
  | "due-date-in-past"
  | "goal-not-found";

/** A linha do banco como entrada não confiável: confere o formato e depois a meta. */
export const goalRowSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    target_in_cents: z.number().int(),
    initial_saved_in_cents: z.number().int(),
    due_date: z.string(),
  })
  .transform((row) => ({
    id: row.id,
    title: row.title,
    targetInCents: row.target_in_cents,
    initialSavedInCents: row.initial_saved_in_cents,
    dueDate: row.due_date,
  }))
  .pipe(goalSchema);
