import { z } from "zod";

/** A tabela `transactions`. */
export const transactionModel = z.object({
  id: z.uuid(),
  kind: z.enum(["expense", "income", "saving"]),
  description: z.string(),
  amount_in_cents: z.number().int(),
  date: z.iso.date(),
  envelope_id: z.string().nullable(),
  goal_id: z.uuid().nullable(),
  task_id: z.uuid().nullable(),
});

export type TransactionModel = z.infer<typeof transactionModel>;
