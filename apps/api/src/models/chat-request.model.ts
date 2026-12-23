import { z } from "zod";

export const chatRequestModel = z.object({
  id: z.uuid(),
  session_id: z.uuid(),
  phrase: z.string(),
  mode: z.enum(["create", "find", "edit", "delete"]),
  sent_on: z.iso.date(),
  engine: z.enum(["rules", "trained-model"]),
  // jsonb: o formato é conferido pelo schema do pedido.
  envelope_names: z.unknown(),
  reply: z.unknown(),
  failure: z.string().nullable(),
  outcome: z.enum(["confirmed", "cancelled"]).nullable(),
  reviewed_cards: z.unknown(),
  reviewed_tasks: z.unknown(),
});

export type ChatRequestModel = z.infer<typeof chatRequestModel>;
