import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { EnvelopeMapper } from "../mappers/envelope.mapper.ts";
import { TransactionMapper } from "../mappers/transaction.mapper.ts";
import { expense, groceries, income } from "../tests/finances.ts";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import { PostgresEnvelopeRepository } from "./envelope.repository.ts";
import {
  InMemoryOpeningBalanceRepository,
  type OpeningBalanceRepository,
  PostgresOpeningBalanceRepository,
} from "./opening-balance.repository.ts";
import {
  InMemoryTransactionRepository,
  PostgresTransactionRepository,
  type TransactionRepository,
} from "./transaction.repository.ts";

let testDatabase: TestDatabase;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase?.drop());
beforeEach(async () => {
  await testDatabase.database`TRUNCATE transactions, account_settings`;
});

const postgresTransactions = () =>
  new PostgresTransactionRepository(testDatabase.database, new TransactionMapper());

describe.each<[string, () => TransactionRepository]>([
  ["Postgres", postgresTransactions],
  ["memória", () => new InMemoryTransactionRepository()],
])("lançamentos: %s", (_name, createRepository) => {
  const market = expense("Mercado", groceries.id, 5000);
  const salary = income("Salário", 620000);

  it("devolve iguais aos que foram gravados, na ordem em que foram gravados", async () => {
    const transactions = createRepository();
    expect(await transactions.list()).toEqual([]);
    await transactions.save(salary);
    await transactions.save(market);
    expect(await transactions.list()).toEqual([salary, market]);
  });

  it("o excluído some, e um pedido repetido não o traz de volta", async () => {
    const transactions = createRepository();
    await transactions.save(market);
    await transactions.save(salary);
    await transactions.remove(market.id);
    await transactions.save(market);
    expect(await transactions.list()).toEqual([salary]);
  });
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

describe("tabelas envelopes, transactions e account_settings", () => {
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

  it("recusa o que não faz sentido, mesmo se a API deixar passar", async () => {
    const onlyForExpense = /transactions_envelope_only_for_expense/;
    const market = expense("Mercado", groceries.id, 5000);
    const save = (change: object) => postgresTransactions().save({ ...market, ...change });
    await expect(save({ envelopeId: null })).rejects.toThrow(onlyForExpense);
    await expect(save({ kind: "income" })).rejects.toThrow(onlyForExpense);
    await expect(save({ envelopeId: "viagens" })).rejects.toThrow(/foreign key/);
    const openingBalance = new PostgresOpeningBalanceRepository(testDatabase.database);
    await expect(openingBalance.save(-1)).rejects.toThrow(/check/);
  });
});
