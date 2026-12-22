/** O que aconteceu com uma tarefa, e por quem. */

import { z } from "zod";

const taskEventKindSchema = z.enum(["created", "edited", "closed", "reopened", "removed"]);
const taskOriginSchema = z.enum(["person", "chat", "flow"]);

export type TaskEventKind = z.output<typeof taskEventKindSchema>;
/** Quem mudou a tarefa: a pessoa na tela, o chat ou um fluxo. */
export type TaskOrigin = z.output<typeof taskOriginSchema>;

export type TaskEvent = Readonly<{
  /** Cresce a cada evento; diz a ordem. */
  sequence: number;
  taskId: string;
  kind: TaskEventKind;
  origin: TaskOrigin;
  /** O instante, em ISO 8601. */
  happenedAt: string;
}>;

export const taskEventRowSchema = z
  .object({
    sequence: z.number().int(),
    task_id: z.string(),
    kind: taskEventKindSchema,
    origin: taskOriginSchema,
    happened_at: z.string(),
  })
  .transform(
    (row): TaskEvent => ({
      sequence: row.sequence,
      taskId: row.task_id,
      kind: row.kind,
      origin: row.origin,
      happenedAt: row.happened_at,
    }),
  );
