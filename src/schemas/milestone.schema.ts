/** Milestone: um objetivo que junta tarefas, com prazo opcional. */

import { z } from "zod";
import { isoDateSchema, requiredTextSchema } from "./_schema.base";

export const milestoneSchema = z.object({
  id: z.string(),
  title: requiredTextSchema("title-required"),
  dueDate: isoDateSchema("invalid-date").nullable(),
  /** O dia em que foi fechado; `null` enquanto está aberto. */
  closedDate: isoDateSchema("invalid-date").nullable(),
});

/** Para criar um milestone: nasce aberto. */
export const newMilestoneSchema = milestoneSchema.extend({
  dueDate: milestoneSchema.shape.dueDate.default(null),
  closedDate: milestoneSchema.shape.closedDate.default(null),
});

export type Milestone = Readonly<z.output<typeof milestoneSchema>>;

/** Por que um pedido sobre milestones é recusado: a tela traduz o motivo em texto. */
export type MilestoneRefusal = "title-required" | "invalid-date" | "milestone-not-found";

/** A linha do banco como entrada não confiável: confere o formato e depois o milestone. */
export const milestoneRowSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    due_date: z.string().nullable(),
    closed_date: z.string().nullable(),
  })
  .transform((row) => ({
    id: row.id,
    title: row.title,
    dueDate: row.due_date,
    closedDate: row.closed_date,
  }))
  .pipe(milestoneSchema);
