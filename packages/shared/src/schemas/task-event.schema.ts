/** O que aconteceu com uma tarefa, e por quem. */

import { z } from "zod";

const taskEventKindSchema = z.enum(["created", "edited", "closed", "reopened", "removed"]);
const taskOriginSchema = z.enum(["person", "chat", "flow", "calendar"]);

export const taskEventSchema = z.object({
  /** Cresce a cada evento; diz a ordem. */
  sequence: z.number().int(),
  taskId: z.uuid(),
  kind: taskEventKindSchema,
  origin: taskOriginSchema,
  /** O instante, em ISO 8601. */
  happenedAt: z.iso.datetime(),
});

/** Do mais novo para o mais antigo. */
export const taskEventListResponseSchema = z.object({ events: z.array(taskEventSchema) });

export type TaskEvent = z.infer<typeof taskEventSchema>;
export type TaskEventKind = TaskEvent["kind"];
/** Quem mudou a tarefa: a pessoa na tela, o chat, um fluxo ou a Agenda do Google. */
export type TaskOrigin = TaskEvent["origin"];
export type TaskEventListResponse = z.infer<typeof taskEventListResponseSchema>;
