import { z } from "zod";

/** A tabela `access_keys`. */
export const accessKeyModel = z.object({
  id: z.uuid(),
  key_hash: z.string(),
  device_name: z.string(),
  created_at: z.date(),
  revoked_at: z.date().nullable(),
});

export type AccessKeyModel = z.infer<typeof accessKeyModel>;
