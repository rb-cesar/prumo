import { eventActors } from "@prumo/event-log";
import { z } from "zod";

export const eventModel = z.object({
  sequence: z.number().int(),
  id: z.uuid(),
  type: z.string(),
  subject_kind: z.enum(["task", "milestone"]),
  subject_id: z.uuid(),
  actor: z.enum(eventActors),
  at: z.date(),
  data: z.record(z.string(), z.unknown()),
});

export type EventModel = z.infer<typeof eventModel>;
