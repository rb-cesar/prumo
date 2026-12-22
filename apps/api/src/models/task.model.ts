import { z } from "zod";

/** A tabela `tasks`. */
export const taskModel = z.object({
  id: z.uuid(),
  title: z.string(),
  stage: z.enum(["todo", "doing", "done"]),
  priority: z.enum(["high", "medium", "low"]),
  due_date: z.iso.date().nullable(),
  due_time: z.string().nullable(),
  cycle_start: z.iso.date().nullable(),
  amount_in_cents: z.number().int().nullable(),
  money_direction: z.enum(["expense", "income"]).nullable(),
  envelope_id: z.string().nullable(),
  done_date: z.iso.date().nullable(),
});

export type TaskModel = z.infer<typeof taskModel>;
