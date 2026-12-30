import type { Task } from "@prumo/shared/schemas/task.schema";
import type { TaskEvent } from "@prumo/shared/schemas/task-event.schema";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { milestoneCreationEvent, milestoneRemovalEvent } from "../helpers/milestone-events.ts";
import {
  taskCreationEvents,
  taskEditEvents,
  taskReleaseEvent,
  taskRemovalEvent,
} from "../helpers/task-events.ts";
import { EventMapper } from "../mappers/event.mapper.ts";
import { MilestoneMapper } from "../mappers/milestone.mapper.ts";
import { TaskMapper } from "../mappers/task.mapper.ts";
import { TaskEventMapper } from "../mappers/task-event.mapper.ts";
import { groceries } from "../tests/finances.ts";
import { milestone, task } from "../tests/tasks.ts";
import { createTestDatabase, type TestDatabase } from "../tests/test-database.ts";
import { InMemoryEventRepository, PostgresEventRepository } from "./event.repository.ts";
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
  await testDatabase.database`TRUNCATE events, tasks, milestones CASCADE`;
});

type Repositories = {
  tasks: TaskRepository;
  milestones: MilestoneRepository;
  history(taskId: string): Promise<TaskEvent[]>;
};

function postgresRepositories(): Repositories {
  const { database } = testDatabase;
  const events = new PostgresEventRepository(database, new EventMapper());
  return {
    tasks: new PostgresTaskRepository(database, new TaskMapper(), events),
    milestones: new PostgresMilestoneRepository(database, new MilestoneMapper(), events),
    history: async (taskId) => new TaskEventMapper().toHistory(await events.listBySubject(taskId)),
  };
}

function memoryRepositories(): Repositories {
  const events = new InMemoryEventRepository();
  return {
    tasks: new InMemoryTaskRepository(events),
    milestones: new InMemoryMilestoneRepository(events),
    history: async (taskId) => new TaskEventMapper().toHistory(await events.listBySubject(taskId)),
  };
}

const creations = (tasks: readonly Task[], actor: "person" | "chat") =>
  tasks.map((added) => ({ task: added, events: taskCreationEvents(added, actor) }));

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

describe.each<[string, () => Repositories]>([
  ["Postgres", postgresRepositories],
  ["memória", memoryRepositories],
])("tarefas: %s", (_name, createRepositories) => {
  const kindsOf = async ({ history }: Repositories, taskId: string) =>
    (await history(taskId)).map(({ kind, origin }) => `${kind} ${origin}`);

  it("devolve iguais às que foram gravadas, na ordem, e acha pelo id", async () => {
    const { tasks } = createRepositories();
    await tasks.add(creations([simple, complete], "person"));
    expect(await tasks.list()).toEqual([simple, complete]);
    expect(await tasks.findById(complete.id)).toEqual(complete);
  });

  it("guarda o que aconteceu e por quem, do mais novo para o mais antigo", async () => {
    const repositories = createRepositories();
    const { tasks } = repositories;
    await tasks.add(creations([simple, complete], "chat"));
    const renamed = { ...simple, title: "Ligar amanhã", dueDate: "2026-12-30" };
    await tasks.save(renamed, taskEditEvents(simple, renamed, "flow"));

    expect((await tasks.findById(simple.id))?.title).toBe("Ligar amanhã");
    // Prazo e título mudaram juntos: dois eventos no log, uma linha no histórico.
    expect(await kindsOf(repositories, simple.id)).toEqual(["edited flow", "created chat"]);
    expect(await kindsOf(repositories, complete.id)).toEqual(["closed chat", "created chat"]);
  });

  it("a excluída some, e um pedido repetido não a traz de volta nem repete evento", async () => {
    const repositories = createRepositories();
    const { tasks } = repositories;
    await tasks.add(creations([simple], "person"));
    await tasks.remove(simple.id, [taskRemovalEvent(simple, "person")]);
    await tasks.add(creations([simple], "person"));
    await tasks.remove(simple.id, [taskRemovalEvent(simple, "person")]);
    await tasks.save(simple, [taskReleaseEvent(simple, "person")]);

    expect(await tasks.list()).toEqual([]);
    expect(await tasks.findById(simple.id)).toBeNull();
    expect(await kindsOf(repositories, simple.id)).toEqual(["removed person", "created person"]);
  });

  it("solta as tarefas do milestone, que some depois", async () => {
    const repositories = createRepositories();
    const { tasks, milestones } = repositories;
    const created = [milestoneCreationEvent(renovation, "person")];
    await milestones.add(renovation, created);
    await milestones.save({ ...renovation, title: "Reforma da sala" }, []);
    expect(await milestones.findById(renovation.id)).toMatchObject({ title: "Reforma da sala" });
    const inside = task({ milestoneId: renovation.id });
    await tasks.add(creations([inside], "person"));

    await tasks.releaseFromMilestone(renovation.id, (released) =>
      taskReleaseEvent(released, "person"),
    );
    await milestones.remove(renovation.id, [milestoneRemovalEvent(renovation, "person")]);
    await milestones.add(renovation, created);

    expect(await milestones.list()).toEqual([]);
    expect((await tasks.findById(inside.id))?.milestoneId).toBeNull();
    expect(await kindsOf(repositories, inside.id)).toEqual(["edited person", "created person"]);
  });
});

describe("tabela tasks", () => {
  it("recusa o que não faz sentido, mesmo se a API deixar passar", async () => {
    const { tasks } = postgresRepositories();
    const add = (change: object) =>
      tasks.add([{ task: { ...task(), ...change } as unknown as Task, events: [] }]);
    const money = { amountInCents: 100, direction: "income", envelopeId: groceries.id };
    await expect(add({ dueTime: "10:00" })).rejects.toThrow(/tasks_time_needs_due_date/);
    await expect(add({ status: "closed" })).rejects.toThrow(/tasks_closed_has_date/);
    await expect(add({ money })).rejects.toThrow(/tasks_envelope_only_for_expense/);
    await expect(add({ milestoneId: crypto.randomUUID() })).rejects.toThrow(/foreign key/);
  });

  it("um lote com uma tarefa recusada não grava nenhuma, nem os eventos", async () => {
    const { tasks, history } = postgresRepositories();
    const bad = { ...task(), dueTime: "10:00" };
    await expect(tasks.add(creations([simple, bad], "chat"))).rejects.toThrow(
      /tasks_time_needs_due_date/,
    );
    expect(await tasks.list()).toEqual([]);
    expect(await history(simple.id)).toEqual([]);
  });
});
