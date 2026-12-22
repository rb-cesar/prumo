import { z } from "zod";

export const taskModel = z.object({
  id: z.uuid(),
  title: z.string(),
  status: z.enum(["open", "closed"]),
  priority: z.enum(["high", "medium", "low"]),
  due_date: z.iso.date().nullable(),
  due_time: z.string().nullable(),
  milestone_id: z.uuid().nullable(),
  amount_in_cents: z.number().int().nullable(),
  money_direction: z.enum(["expense", "income"]).nullable(),
  envelope_id: z.string().nullable(),
  closed_date: z.iso.date().nullable(),
});

export type TaskModel = z.infer<typeof taskModel>;
