import { z } from "zod";

/** Uma chave de acesso guardada. Fica só na API: o app nunca vê o hash. */
export const accessKeySchema = z.object({
  id: z.uuid(),
  keyHash: z.string(),
  deviceName: z.string(),
  createdAt: z.date(),
  /** `null` enquanto a chave vale. */
  revokedAt: z.date().nullable(),
});

export type AccessKey = z.infer<typeof accessKeySchema>;
