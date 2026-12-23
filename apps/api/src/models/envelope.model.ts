import { z } from "zod";

export const envelopeModel = z.object({
  id: z.string(),
  name: z.string(),
  budget_in_cents: z.number().int(),
  is_fixed: z.boolean(),
});

export type EnvelopeModel = z.infer<typeof envelopeModel>;
