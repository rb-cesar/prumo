import { describe, expect, it } from "vitest";
import { Transaction } from "../domain/finance/transaction";
import { Goal } from "../domain/goals/goal";
import { TestDatabase } from "../infra/database/test-database";
import { FixedClock } from "../infra/fixed-clock";
import {
  createFakeGoalsRepository,
  createSqliteGoalsRepository,
  type GoalsRepository,
} from "./goals";
import { createSqliteTransactionsRepository } from "./transactions";

const clock = new FixedClock("2026-11-13");

const trip = Goal.create(
  {
    id: "trip",
    title: "Viagem de julho",
    targetInCents: 500000,
    initialSavedInCents: 180000,
    dueDate: "2027-06-30",
  },
  "2026-11-13",
);
const reserve = Goal.create(
  { id: "reserve", title: "Reserva", targetInCents: 1800000, dueDate: "2027-12-31" },
  "2026-11-13",
);

const adapters: Array<[string, () => Promise<GoalsRepository>]> = [
  [
    "SQLite em memória",
    async () => createSqliteGoalsRepository(await TestDatabase.create(), clock),
  ],
  ["fake", async () => createFakeGoalsRepository()],
];

describe.each(adapters)("GoalsRepository (%s)", (_name, createAdapter) => {
  it("devolve a meta que foi gravada, igual, e começa vazio", async () => {
    const repository = await createAdapter();
    expect(await repository.listGoals()).toEqual([]);

    await repository.saveGoal(trip);
    await repository.saveGoal(reserve);

    const stored = await repository.listGoals();
    expect(stored.map((goal) => goal.toRecord())).toEqual([trip.toRecord(), reserve.toRecord()]);
  });

  it("grava de novo a mesma meta sem duplicar", async () => {
    const repository = await createAdapter();
    await repository.saveGoal(trip);

    await repository.saveGoal(Goal.fromRecord({ ...trip.toRecord(), title: "Viagem corrigida" }));

    const stored = await repository.listGoals();
    expect(stored.map((goal) => goal.title)).toEqual(["Viagem corrigida"]);
  });

  it("não lista a meta removida", async () => {
    const repository = await createAdapter();
    await repository.saveGoal(trip);

    await repository.removeGoal(trip.id);

    expect(await repository.listGoals()).toEqual([]);
  });
});

describe("GoalsRepository: aporte e meta excluída (SQLite)", () => {
  it("o aporte continua no financeiro depois de a meta ser excluída", async () => {
    const database = await TestDatabase.create();
    const goals = createSqliteGoalsRepository(database, clock);
    const transactions = createSqliteTransactionsRepository(database, clock);
    await goals.saveGoal(trip);
    await transactions.saveTransaction(
      Transaction.create({
        id: "tx-1",
        kind: "saving",
        amountInCents: 10000,
        date: "2026-11-13",
        description: "Aporte: Viagem de julho",
        goalId: "trip",
      }),
    );

    await goals.removeGoal("trip");

    const stored = await transactions.listTransactions();
    expect(stored.map((transaction) => transaction.goalId)).toEqual(["trip"]);
  });
});
