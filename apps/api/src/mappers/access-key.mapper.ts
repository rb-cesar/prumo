import { z } from "zod";

/** Uma chave de acesso guardada. A chave em si não está aqui: só o hash dela. */
export type AccessKey = {
  id: string;
  keyHash: string;
  deviceName: string;
  createdAt: Date;
  /** `null` enquanto a chave vale. */
  revokedAt: Date | null;
};

const accessKeyRowSchema = z.object({
  id: z.uuid(),
  key_hash: z.string(),
  device_name: z.string(),
  created_at: z.date(),
  revoked_at: z.date().nullable(),
});

export type AccessKeyRow = z.infer<typeof accessKeyRowSchema>;

/** Converte a linha de `access_keys` na chave, e o contrário. */
export class AccessKeyMapper {
  fromDatabase(row: unknown): AccessKey {
    const { id, key_hash, device_name, created_at, revoked_at } = accessKeyRowSchema.parse(row);
    return {
      id,
      keyHash: key_hash,
      deviceName: device_name,
      createdAt: created_at,
      revokedAt: revoked_at,
    };
  }

  toDatabase(accessKey: AccessKey): AccessKeyRow {
    return {
      id: accessKey.id,
      key_hash: accessKey.keyHash,
      device_name: accessKey.deviceName,
      created_at: accessKey.createdAt,
      revoked_at: accessKey.revokedAt,
    };
  }
}
