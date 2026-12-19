import { z } from "zod";

/** A tabela `goals`. */
export const goalModel = z.object({
  id: z.uuid(),
  title: z.string(),
  target_in_cents: z.number().int(),
  initial_saved_in_cents: z.number().int(),
  due_date: z.iso.date(),
});

export type GoalModel = z.infer<typeof goalModel>;
