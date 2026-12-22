import { z } from "zod";

/** O app nunca vê o hash. */
export const accessKeySchema = z.object({
  id: z.uuid(),
  keyHash: z.string(),
  deviceName: z.string(),
  createdAt: z.date(),
  /** `null` enquanto a chave vale. */
  revokedAt: z.date().nullable(),
});

export type AccessKey = z.infer<typeof accessKeySchema>;
