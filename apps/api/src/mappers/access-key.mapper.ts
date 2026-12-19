import { type AccessKeyModel, accessKeyModel } from "../models/access-key.model.ts";
import { type AccessKey, accessKeySchema } from "../schemas/access-key.schema.ts";

/** Converte a chave de acesso da tabela para o código, e o contrário, conferindo o resultado. */
export class AccessKeyMapper {
  fromDatabase(model: AccessKeyModel): AccessKey {
    return accessKeySchema.parse({
      id: model.id,
      keyHash: model.key_hash,
      deviceName: model.device_name,
      createdAt: model.created_at,
      revokedAt: model.revoked_at,
    });
  }

  toDatabase(accessKey: AccessKey): AccessKeyModel {
    return accessKeyModel.parse({
      id: accessKey.id,
      key_hash: accessKey.keyHash,
      device_name: accessKey.deviceName,
      created_at: accessKey.createdAt,
      revoked_at: accessKey.revokedAt,
    });
  }
}
