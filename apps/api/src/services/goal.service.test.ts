import { describe, expect, it } from "vitest";
import { InMemoryGoalRepository } from "../repositories/goal.repository.ts";
import { InMemoryTransactionRepository } from "../repositories/transaction.repository.ts";
import { FixedClock } from "../tests/fixed-clock.ts";
import { dentist, today, trip } from "../tests/goals.ts";
import { GoalService } from "./goal.service.ts";
import { GoalListService } from "./goal-list.service.ts";
import { GoalProgressService } from "./goal-progress.service.ts";
import { RequiredPaceService } from "./required-pace.service.ts";

const transactionId = "c1a7a8f4-6f0b-4b7e-8a51-2f3f0c9d4e33";

function setUp() {
  const goals = new InMemoryGoalRepository();
  const transactions = new InMemoryTransactionRepository();
  const listService = new GoalListService(new GoalProgressService(), new RequiredPaceService());
  const service = new GoalService(goals, transactions, listService, new FixedClock(today));
  return { goals, transactions, service };
}

describe("GoalService.create (BR-M01)", () => {
  it("grava a meta; o mesmo pedido de novo não cria outra", async () => {
    const { goals, service } = setUp();
    await service.create(trip);
    await service.create(trip);
    expect(await goals.list()).toEqual([trip]);
  });

  it("aceita prazo hoje e recusa prazo no passado, sem gravar", async () => {
    const { goals, service } = setUp();
    await expect(service.create({ ...trip, dueDate: "2026-11-12" })).rejects.toMatchObject({
      reason: "due-date-in-past",
    });
    expect(await goals.list()).toEqual([]);

    await service.create({ ...trip, dueDate: today });
    expect(await goals.list()).toHaveLength(1);
  });
});

describe("GoalService.contribute (BR-M03)", () => {
  it("grava um lançamento de guardar, de hoje, ligado à meta, e o guardado sobe", async () => {
    const { transactions, service } = setUp();
    await service.create(dentist);
    await service.contribute({ goalId: dentist.id, transactionId, amountInCents: 20000 });

    expect(await transactions.listContributions()).toEqual([
      {
        id: transactionId,
        kind: "saving",
        description: "Aporte: Dentista",
        amountInCents: 20000,
        date: today,
        envelopeId: null,
        goalId: dentist.id,
        taskId: null,
      },
    ]);
    expect((await service.list()).goals[0]?.savedInCents).toBe(20000);
  });

  it("o mesmo pedido repetido conta uma vez só", async () => {
    const { service } = setUp();
    await service.create(dentist);
    const contribution = { goalId: dentist.id, transactionId, amountInCents: 20000 };
    await service.contribute(contribution);
    await service.contribute(contribution);
    expect((await service.list()).goals[0]?.savedInCents).toBe(20000);
  });

  it("uma meta concluída ainda aceita aporte", async () => {
    const { service } = setUp();
    await service.create({ ...dentist, initialSavedInCents: 80000 });
    await service.contribute({ goalId: dentist.id, transactionId, amountInCents: 5000 });
    expect((await service.list()).goals[0]?.savedInCents).toBe(85000);
  });

  it("recusa o aporte numa meta que não existe ou foi excluída, sem gravar", async () => {
    const { transactions, service } = setUp();
    const contribute = () =>
      service.contribute({ goalId: dentist.id, transactionId, amountInCents: 20000 });
    await expect(contribute()).rejects.toMatchObject({ reason: "goal-not-found" });

    await service.create(dentist);
    await service.remove(dentist.id);
    await expect(contribute()).rejects.toMatchObject({ reason: "goal-not-found" });
    expect(await transactions.listContributions()).toEqual([]);
  });
});

describe("GoalService.remove (BR-M07)", () => {
  it("a meta sai da lista e os aportes continuam nos lançamentos", async () => {
    const { transactions, service } = setUp();
    await service.create(dentist);
    await service.contribute({ goalId: dentist.id, transactionId, amountInCents: 20000 });
    await service.remove(dentist.id);
    expect((await service.list()).goals).toEqual([]);
    expect(await transactions.listContributions()).toHaveLength(1);
  });
});
