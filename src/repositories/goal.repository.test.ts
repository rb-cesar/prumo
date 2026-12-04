import { describe, expect, it } from "vitest";
import { TestDatabase } from "../infra/database/test-database";
import { FixedClock } from "../infra/fixed-clock";
import { SqliteTransactionRepository } from "../repositories/transaction.repository";
import type { Goal } from "../schemas/goal.schema";
import { newTransactionSchema } from "../schemas/transaction.schema";
import {
  type GoalRepository,
  InMemoryGoalRepository,
  SqliteGoalRepository,
} from "./goal.repository";

const clock = new FixedClock("2026-11-13");

const trip: Goal = {
  id: "trip",
  title: "Viagem de julho",
  targetInCents: 500000,
  initialSavedInCents: 180000,
  dueDate: "2027-06-30",
};
const reserve: Goal = {
  id: "reserve",
  title: "Reserva",
  targetInCents: 1800000,
  initialSavedInCents: 0,
  dueDate: "2027-12-31",
};

const adapters: Array<[string, () => Promise<GoalRepository>]> = [
  ["SQLite em memória", async () => new SqliteGoalRepository(await TestDatabase.create(), clock)],
  ["memória", async () => new InMemoryGoalRepository()],
];

describe.each(adapters)("GoalRepository (%s)", (_name, createAdapter) => {
  it("devolve a meta que foi gravada, igual, e começa vazio", async () => {
    const repository = await createAdapter();
    expect(await repository.list()).toEqual([]);

    await repository.save(trip);
    await repository.save(reserve);

    const stored = await repository.list();
    expect(stored).toEqual([trip, reserve]);
  });

  it("grava de novo a mesma meta sem duplicar", async () => {
    const repository = await createAdapter();
    await repository.save(trip);

    await repository.save({ ...trip, title: "Viagem corrigida" });

    const stored = await repository.list();
    expect(stored.map((goal) => goal.title)).toEqual(["Viagem corrigida"]);
  });

  it("não lista a meta removida", async () => {
    const repository = await createAdapter();
    await repository.save(trip);

    await repository.remove(trip.id);

    expect(await repository.list()).toEqual([]);
  });
});

describe("GoalRepository: aporte e meta excluída (SQLite)", () => {
  it("o aporte continua no financeiro depois de a meta ser excluída", async () => {
    const database = await TestDatabase.create();
    const goals = new SqliteGoalRepository(database, clock);
    const transactions = new SqliteTransactionRepository(database, clock);
    await goals.save(trip);
    await transactions.save(
      newTransactionSchema.parse({
        id: "tx-1",
        kind: "saving",
        amountInCents: 10000,
        date: "2026-11-13",
        description: "Aporte: Viagem de julho",
        goalId: "trip",
      }),
    );

    await goals.remove("trip");

    const stored = await transactions.list();
    expect(stored.map((transaction) => transaction.goalId)).toEqual(["trip"]);
  });
});
