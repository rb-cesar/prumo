import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AccessKeyMapper } from "../mappers/access-key.mapper.ts";
import type { AccessKey } from "../schemas/access-key.schema.ts";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import {
  type AccessKeyRepository,
  InMemoryAccessKeyRepository,
  PostgresAccessKeyRepository,
} from "./access-key.repository.ts";

const phoneKey: AccessKey = {
  id: "0b7d6f0e-5c52-4a39-9d4f-0d7b3a1f2c11",
  keyHash: "hash-do-celular",
  deviceName: "Meu celular",
  createdAt: new Date("2026-12-19T12:00:00.000Z"),
  revokedAt: null,
};
const revokedAt = new Date("2026-12-20T08:30:00.000Z");

let testDatabase: TestDatabase;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase?.drop());
beforeEach(async () => {
  await testDatabase.database`TRUNCATE access_keys`;
});

// As duas versões cumprem o mesmo contrato: a da memória só serve para os testes se agir igual.
describe.each<[string, () => AccessKeyRepository]>([
  ["Postgres", () => new PostgresAccessKeyRepository(testDatabase.database, new AccessKeyMapper())],
  ["memória", () => new InMemoryAccessKeyRepository()],
])("AccessKeyRepository: %s", (_name, createRepository) => {
  it("encontra a chave guardada pelo hash e pelo aparelho", async () => {
    const repository = createRepository();
    await repository.save(phoneKey);
    expect(await repository.findActiveByHash(phoneKey.keyHash)).toEqual(phoneKey);
    expect(await repository.findActiveByDevice(phoneKey.deviceName)).toEqual(phoneKey);
  });

  it("devolve null para o que não existe", async () => {
    const repository = createRepository();
    expect(await repository.findActiveByHash("outro")).toBeNull();
    expect(await repository.findActiveByDevice("Outro")).toBeNull();
  });

  it("não devolve a chave cancelada", async () => {
    const repository = createRepository();
    await repository.save(phoneKey);
    await repository.save({ ...phoneKey, revokedAt });
    expect(await repository.findActiveByHash(phoneKey.keyHash)).toBeNull();
    expect(await repository.findActiveByDevice(phoneKey.deviceName)).toBeNull();
  });
});

describe("tabela access_keys", () => {
  const otherKey = {
    ...phoneKey,
    id: "5a2f1c7e-9a3b-4a53-8f0c-6f8f5b0f7a22",
    keyHash: "outro-hash",
  };

  it("recusa duas chaves ativas para o mesmo aparelho, e aceita depois de cancelar a primeira", async () => {
    const repository = new PostgresAccessKeyRepository(
      testDatabase.database,
      new AccessKeyMapper(),
    );
    await repository.save(phoneKey);
    await expect(repository.save(otherKey)).rejects.toThrow(/access_keys_one_active_per_device/);

    await repository.save({ ...phoneKey, revokedAt });
    await repository.save(otherKey);
    expect(await repository.findActiveByDevice(phoneKey.deviceName)).toEqual(otherKey);
  });

  it("fica fechada na API própria do Supabase", async () => {
    const rows = await testDatabase.database`
      SELECT relname FROM pg_class
       WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND NOT relrowsecurity
    `;
    expect(rows.map((row) => row.relname)).toEqual([]);
  });
});
