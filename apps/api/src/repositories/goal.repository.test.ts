import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GoalMapper } from "../mappers/goal.mapper.ts";
import { TransactionMapper } from "../mappers/transaction.mapper.ts";
import { contributionTo, dentist, trip } from "../tests/goals.ts";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import {
  type GoalRepository,
  InMemoryGoalRepository,
  PostgresGoalRepository,
} from "./goal.repository.ts";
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
  await testDatabase.database`TRUNCATE goals, transactions`;
});

const postgresGoals = () => new PostgresGoalRepository(testDatabase.database, new GoalMapper());
const postgresTransactions = () =>
  new PostgresTransactionRepository(testDatabase.database, new TransactionMapper());

/** As duas versões de cada repository cumprem o mesmo contrato. */
type Repositories = { goals: GoalRepository; transactions: TransactionRepository };

describe.each<[string, () => Repositories]>([
  ["Postgres", () => ({ goals: postgresGoals(), transactions: postgresTransactions() })],
  [
    "memória",
    () => ({
      goals: new InMemoryGoalRepository(),
      transactions: new InMemoryTransactionRepository(),
    }),
  ],
])("metas e aportes: %s", (_name, createRepositories) => {
  it("devolve a meta igual à que foi gravada, e começa vazio", async () => {
    const { goals } = createRepositories();
    expect(await goals.list()).toEqual([]);
    expect(await goals.findById(trip.id)).toBeNull();

    await goals.save(trip);
    await goals.save(dentist);

    expect(await goals.list()).toHaveLength(2);
    expect(await goals.list()).toEqual(expect.arrayContaining([trip, dentist]));
    expect(await goals.findById(trip.id)).toEqual(trip);
  });

  it("grava de novo a mesma meta sem duplicar", async () => {
    const { goals } = createRepositories();
    await goals.save(trip);
    const changed = { ...dentist, id: trip.id };
    await goals.save(changed);
    expect(await goals.list()).toEqual([changed]);
  });

  it("a meta excluída some, e um pedido repetido não a traz de volta", async () => {
    const { goals } = createRepositories();
    await goals.save(trip);
    await goals.remove(trip.id);
    await goals.save(trip);
    expect(await goals.list()).toEqual([]);
    expect(await goals.findById(trip.id)).toBeNull();
  });

  it("devolve só os aportes ligados a uma meta, mesmo depois de ela ser excluída", async () => {
    const { goals, transactions } = createRepositories();
    const contribution = contributionTo(trip.id, 10000);
    await goals.save(trip);
    await transactions.save(contribution);
    await transactions.save(contributionTo(null, 5000));
    await goals.remove(trip.id);
    expect(await transactions.listContributions()).toEqual([contribution]);
  });

  it("grava de novo o mesmo aporte sem duplicar", async () => {
    const { goals, transactions } = createRepositories();
    const contribution = contributionTo(trip.id, 10000);
    await goals.save(trip);
    await transactions.save(contribution);
    const changed = { ...contribution, amountInCents: 12345, description: "Outro" };
    await transactions.save(changed);
    expect(await transactions.listContributions()).toEqual([changed]);
  });
});

describe("tabelas goals e transactions", () => {
  it("guarda valores maiores que os de um inteiro comum", async () => {
    const huge = { ...trip, targetInCents: 900_000_000_000 };
    await postgresGoals().save(huge);
    expect(await postgresGoals().findById(trip.id)).toEqual(huge);
  });

  it("recusa o que não faz sentido, mesmo se a API deixar passar", async () => {
    await expect(postgresGoals().save({ ...trip, targetInCents: 0 })).rejects.toThrow(/check/);
    await expect(postgresGoals().save({ ...trip, title: " " })).rejects.toThrow(/check/);
    await postgresGoals().save(trip);
    const contribution = contributionTo(trip.id, 10000);
    await expect(postgresTransactions().save({ ...contribution, kind: "income" })).rejects.toThrow(
      /transactions_goal_only_for_saving/,
    );
    await expect(
      postgresTransactions().save({ ...contribution, goalId: dentist.id }),
    ).rejects.toThrow(/foreign key/);
  });
});
