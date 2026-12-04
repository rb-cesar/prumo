/** O fechamento de um ciclo (doc/business-rules/history.md, BR-H08). */

import { z } from "zod";

export const cycleClosingSchema = z.object({
  cycleStart: z.string(),
  /** Quantas tarefas o ciclo tinha quando acabou; `null` se não se sabe (ciclos antigos). */
  plannedCount: z.number().int().nullable(),
});

export type CycleClosing = Readonly<z.output<typeof cycleClosingSchema>>;

/** A linha do banco como entrada não confiável. */
export const cycleClosingRowSchema = z
  .object({ cycle_start: z.string(), planned_count: z.number().int().nullable() })
  .transform((row) => ({ cycleStart: row.cycle_start, plannedCount: row.planned_count }))
  .pipe(cycleClosingSchema);
