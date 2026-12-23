import type { Task } from "@prumo/shared/schemas/task.schema";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MilestoneMapper } from "../mappers/milestone.mapper.ts";
import { TaskMapper } from "../mappers/task.mapper.ts";
import { TaskEventMapper } from "../mappers/task-event.mapper.ts";
import { groceries } from "../tests/finances.ts";
import { milestone, task } from "../tests/tasks.ts";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import {
  InMemoryMilestoneRepository,
  type MilestoneRepository,
  PostgresMilestoneRepository,
} from "./milestone.repository.ts";
import {
  InMemoryTaskRepository,
  PostgresTaskRepository,
  type TaskRepository,
} from "./task.repository.ts";

let testDatabase: TestDatabase;
beforeAll(async () => {
  testDatabase = await createTestDatabase();
});
afterAll(() => testDatabase?.drop());
beforeEach(async () => {
  await testDatabase.database`TRUNCATE task_events, tasks, milestones CASCADE`;
});

const postgresTasks = () =>
  new PostgresTaskRepository(testDatabase.database, new TaskMapper(), new TaskEventMapper());
const postgresMilestones = () =>
  new PostgresMilestoneRepository(testDatabase.database, new MilestoneMapper());

const renovation = milestone({ dueDate: "2026-12-20" });
const simple = task({ title: "Ligar para o dentista" });
const complete = task({
  title: "Pagar a internet",
  priority: "high",
  dueDate: "2026-11-13",
  dueTime: "09:30",
  money: { amountInCents: 9990, direction: "expense", envelopeId: groceries.id },
  closedDate: "2026-11-13",
});

describe.each<[string, () => TaskRepository, () => MilestoneRepository]>([
  ["Postgres", postgresTasks, postgresMilestones],
  ["memória", () => new InMemoryTaskRepository(), () => new InMemoryMilestoneRepository()],
])("tarefas: %s", (_name, createRepository, createMilestones) => {
  const kindsOf = async (tasks: TaskRepository, taskId: string) =>
    (await tasks.listEvents(taskId)).map(({ kind, origin }) => `${kind} ${origin}`);

  it("devolve iguais às que foram gravadas, na ordem, e acha pelo id", async () => {
    const tasks = createRepository();
    await tasks.add([simple, complete], "person");
    expect(await tasks.list()).toEqual([simple, complete]);
    expect(await tasks.findById(complete.id)).toEqual(complete);
  });

  it("guarda o que aconteceu e por quem, do mais novo para o mais antigo", async () => {
    const tasks = createRepository();
    await tasks.add([simple, complete], "chat");
    const renamed = { ...simple, title: "Ligar amanhã" };
    await tasks.save(renamed, { kind: "edited", origin: "flow" });

    expect((await tasks.findById(simple.id))?.title).toBe("Ligar amanhã");
    expect(await kindsOf(tasks, simple.id)).toEqual(["edited flow", "created chat"]);
    expect(await kindsOf(tasks, complete.id)).toEqual(["closed chat", "created chat"]);
  });

  it("a excluída some, e um pedido repetido não a traz de volta nem repete evento", async () => {
    const tasks = createRepository();
    await tasks.add([simple], "person");
    await tasks.remove(simple.id, "person");
    await tasks.add([simple], "person");
    await tasks.remove(simple.id, "person");
    await tasks.save(simple, { kind: "edited", origin: "person" });

    expect(await tasks.list()).toEqual([]);
    expect(await tasks.findById(simple.id)).toBeNull();
    expect(await kindsOf(tasks, simple.id)).toEqual(["removed person", "created person"]);
  });

  it("solta as tarefas do milestone, que some depois", async () => {
    const tasks = createRepository();
    const milestones = createMilestones();
    await milestones.add(renovation);
    await milestones.save({ ...renovation, title: "Reforma da sala" });
    expect(await milestones.findById(renovation.id)).toMatchObject({ title: "Reforma da sala" });
    const inside = task({ milestoneId: renovation.id });
    await tasks.add([inside], "person");

    await tasks.releaseFromMilestone(renovation.id, "person");
    await milestones.remove(renovation.id);
    await milestones.add(renovation);

    expect(await milestones.list()).toEqual([]);
    expect((await tasks.findById(inside.id))?.milestoneId).toBeNull();
    expect(await kindsOf(tasks, inside.id)).toEqual(["edited person", "created person"]);
  });
});

describe("tabela tasks", () => {
  it("recusa o que não faz sentido, mesmo se a API deixar passar", async () => {
    const add = (change: object) =>
      postgresTasks().add([{ ...task(), ...change } as unknown as Task], "person");
    const money = { amountInCents: 100, direction: "income", envelopeId: groceries.id };
    await expect(add({ dueTime: "10:00" })).rejects.toThrow(/tasks_time_needs_due_date/);
    await expect(add({ status: "closed" })).rejects.toThrow(/tasks_closed_has_date/);
    await expect(add({ money })).rejects.toThrow(/tasks_envelope_only_for_expense/);
    await expect(add({ milestoneId: crypto.randomUUID() })).rejects.toThrow(/foreign key/);
  });

  it("um lote com uma tarefa recusada não grava nenhuma", async () => {
    const tasks = postgresTasks();
    const bad = { ...task(), dueTime: "10:00" };
    await expect(tasks.add([simple, bad], "chat")).rejects.toThrow(/tasks_time_needs_due_date/);
    expect(await tasks.list()).toEqual([]);
    expect(await tasks.listEvents(simple.id)).toEqual([]);
  });
});
