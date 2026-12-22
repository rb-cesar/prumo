import type { Task } from "@prumo/shared/schemas/task.schema";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TaskMapper } from "../mappers/task.mapper.ts";
import { TransactionMapper } from "../mappers/transaction.mapper.ts";
import { expense, groceries } from "../tests/finances.ts";
import { task } from "../tests/tasks.ts";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import {
  InMemoryTaskRepository,
  PostgresTaskRepository,
  type TaskRepository,
} from "./task.repository.ts";
import { PostgresTransactionRepository } from "./transaction.repository.ts";

let testDatabase: TestDatabase;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase?.drop());
beforeEach(async () => {
  await testDatabase.database`TRUNCATE tasks, transactions`;
});

const postgresTasks = () => new PostgresTaskRepository(testDatabase.database, new TaskMapper());

const simple = task({ title: "Ligar para o dentista" });
const complete = task({
  title: "Pagar a internet",
  stage: "done",
  priority: "high",
  dueDate: "2026-11-13",
  dueTime: "09:30",
  cycleStart: "2026-11-08",
  money: { amountInCents: 9990, direction: "expense", envelopeId: groceries.id },
  doneDate: "2026-11-13",
});

describe.each<[string, () => TaskRepository]>([
  ["Postgres", postgresTasks],
  ["memória", () => new InMemoryTaskRepository()],
])("tarefas: %s", (_name, createRepository) => {
  it("devolve iguais às que foram gravadas e acha pelo id", async () => {
    const tasks = createRepository();
    await tasks.save(simple);
    await tasks.save(complete);
    expect(await tasks.list()).toEqual([simple, complete]);
    expect(await tasks.findById(complete.id)).toEqual(complete);
    await tasks.save({ ...simple, title: "Ligar amanhã" });
    expect((await tasks.findById(simple.id))?.title).toBe("Ligar amanhã");
  });

  it("a excluída some, e um pedido repetido não a traz de volta", async () => {
    const tasks = createRepository();
    await tasks.save(simple);
    await tasks.remove(simple.id);
    await tasks.save(simple);
    expect(await tasks.list()).toEqual([]);
    expect(await tasks.findById(simple.id)).toBeNull();
  });
});

describe("tabela tasks", () => {
  it("recusa o que não faz sentido, mesmo se a API deixar passar", async () => {
    const save = (change: object) =>
      postgresTasks().save({ ...simple, ...change } as unknown as Task);
    const money = { amountInCents: 100, direction: "income", envelopeId: groceries.id };
    await expect(save({ dueTime: "10:00" })).rejects.toThrow(/tasks_time_needs_due_date/);
    await expect(save({ stage: "doing" })).rejects.toThrow(/tasks_doing_only_in_cycle/);
    await expect(save({ stage: "done" })).rejects.toThrow(/tasks_done_has_date/);
    await expect(save({ money })).rejects.toThrow(/tasks_envelope_only_for_expense/);
    await expect(save({ cycleStart: "2026-11-09" })).rejects.toThrow(/check/);
  });

  it("apaga só o lançamento que a tarefa gerou", async () => {
    await postgresTasks().save(complete);
    const transactions = new PostgresTransactionRepository(
      testDatabase.database,
      new TransactionMapper(),
    );
    const byHand = expense("Feira", groceries.id, 500);
    await transactions.save(byHand);
    await transactions.save({ ...expense("Internet", groceries.id, 9990), taskId: complete.id });
    await transactions.removeOfTask(complete.id);
    expect(await transactions.list()).toEqual([byHand]);
  });
});
