import { z } from "zod";

export const taskEventModel = z.object({
  sequence: z.number().int(),
  task_id: z.uuid(),
  kind: z.enum(["created", "edited", "closed", "reopened", "removed"]),
  origin: z.enum(["person", "chat", "flow"]),
  happened_at: z.date(),
});

export type TaskEventModel = z.infer<typeof taskEventModel>;
