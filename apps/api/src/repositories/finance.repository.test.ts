import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { EnvelopeMapper } from "../mappers/envelope.mapper.ts";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import { PostgresEnvelopeRepository } from "./envelope.repository.ts";
import {
  InMemoryOpeningBalanceRepository,
  type OpeningBalanceRepository,
  PostgresOpeningBalanceRepository,
} from "./opening-balance.repository.ts";

let testDatabase: TestDatabase;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase?.drop());
beforeEach(async () => {
  await testDatabase.database`TRUNCATE account_settings`;
});

describe.each<[string, () => OpeningBalanceRepository]>([
  ["Postgres", () => new PostgresOpeningBalanceRepository(testDatabase.database)],
  ["memória", () => new InMemoryOpeningBalanceRepository()],
])("saldo inicial: %s", (_name, createRepository) => {
  it("começa sem resposta, aceita zero e guarda só o último", async () => {
    const openingBalance = createRepository();
    expect(await openingBalance.get()).toBeNull();
    await openingBalance.save(0);
    expect(await openingBalance.get()).toBe(0);
    await openingBalance.save(420000);
    expect(await openingBalance.get()).toBe(420000);
  });
});

describe("tabelas envelopes e account_settings", () => {
  it("traz os envelopes iniciais, na ordem da tela", async () => {
    const envelopes = new PostgresEnvelopeRepository(testDatabase.database, new EnvelopeMapper());
    const list = await envelopes.list();
    expect(list.map(({ name }) => name)).toEqual([
      "Moradia",
      "Mercado",
      "Transporte",
      "Lazer",
      "Saúde",
      "Assinaturas",
      "Restaurantes",
    ]);
    expect(list[0]).toEqual({
      id: "housing",
      name: "Moradia",
      budgetInCents: 220000,
      isFixed: true,
    });
    expect(list.filter(({ isFixed }) => isFixed)).toHaveLength(1);
  });

  it("recusa saldo inicial negativo, mesmo se a API deixar passar", async () => {
    const openingBalance = new PostgresOpeningBalanceRepository(testDatabase.database);
    await expect(openingBalance.save(-1)).rejects.toThrow(/check/);
  });
});
