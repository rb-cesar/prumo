/** O que aconteceu no Prumo, já contado em frases. */

import { z } from "zod";

export const activityItemSchema = z.object({
  id: z.uuid(),
  /** O instante, em ISO 8601. */
  at: z.iso.datetime(),
  actor: z.enum(["person", "chat", "flow", "calendar"]),
  subjectKind: z.enum(["task", "milestone"]),
  /** "Você concluiu a tarefa Conta de luz". */
  text: z.string(),
});

/** Do mais novo para o mais antigo. */
export const activityResponseSchema = z.object({
  today: z.string(),
  items: z.array(activityItemSchema),
});

export type ActivityItem = z.infer<typeof activityItemSchema>;
export type ActivityResponse = z.infer<typeof activityResponseSchema>;
