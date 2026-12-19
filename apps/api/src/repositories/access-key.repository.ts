import type { Database } from "../infra/database/database.ts";
import type { AccessKeyMapper } from "../mappers/access-key.mapper.ts";
import type { AccessKeyModel } from "../models/access-key.model.ts";
import type { AccessKey } from "../schemas/access-key.schema.ts";

/** A ponte com as chaves guardadas. Só devolve as que ainda valem. */
export type AccessKeyRepository = {
  findActiveByHash(keyHash: string): Promise<AccessKey | null>;
  findActiveByDevice(deviceName: string): Promise<AccessKey | null>;
  save(accessKey: AccessKey): Promise<void>;
};

export class PostgresAccessKeyRepository implements AccessKeyRepository {
  private readonly database: Database;
  private readonly mapper: AccessKeyMapper;

  constructor(database: Database, mapper: AccessKeyMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async findActiveByHash(keyHash: string): Promise<AccessKey | null> {
    const [row] = await this.database<AccessKeyModel[]>`
      SELECT id, key_hash, device_name, created_at, revoked_at
        FROM access_keys
       WHERE key_hash = ${keyHash} AND revoked_at IS NULL
    `;
    return row === undefined ? null : this.mapper.fromDatabase(row);
  }

  async findActiveByDevice(deviceName: string): Promise<AccessKey | null> {
    const [row] = await this.database<AccessKeyModel[]>`
      SELECT id, key_hash, device_name, created_at, revoked_at
        FROM access_keys
       WHERE device_name = ${deviceName} AND revoked_at IS NULL
    `;
    return row === undefined ? null : this.mapper.fromDatabase(row);
  }

  async save(accessKey: AccessKey): Promise<void> {
    const row = this.mapper.toDatabase(accessKey);
    await this.database`
      INSERT INTO access_keys (id, key_hash, device_name, created_at, revoked_at)
      VALUES (${row.id}, ${row.key_hash}, ${row.device_name}, ${row.created_at}, ${row.revoked_at})
      ON CONFLICT (id) DO UPDATE SET revoked_at = excluded.revoked_at
    `;
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryAccessKeyRepository implements AccessKeyRepository {
  private readonly accessKeysById = new Map<string, AccessKey>();

  async findActiveByHash(keyHash: string): Promise<AccessKey | null> {
    return this.findActive((accessKey) => accessKey.keyHash === keyHash);
  }

  async findActiveByDevice(deviceName: string): Promise<AccessKey | null> {
    return this.findActive((accessKey) => accessKey.deviceName === deviceName);
  }

  async save(accessKey: AccessKey): Promise<void> {
    this.accessKeysById.set(accessKey.id, accessKey);
  }

  private findActive(matches: (accessKey: AccessKey) => boolean): AccessKey | null {
    const active = [...this.accessKeysById.values()].filter((key) => key.revokedAt === null);
    return active.find(matches) ?? null;
  }
}
