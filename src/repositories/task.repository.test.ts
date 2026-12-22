import { describe, expect, it } from "vitest";
import { FixedClock } from "@/tests/fixed-clock";
import { expenseOf, makeTask } from "@/tests/records";
import { TestDatabase } from "@/tests/test-database";
import {
  InMemoryTaskRepository,
  SqliteTaskRepository,
  type TaskChange,
  type TaskRepository,
} from "./task.repository";
import { SqliteTaskEventRepository } from "./task-event.repository";

const today = "2026-11-13";
const clock = new FixedClock(today);

const payElectricity = makeTask({
  title: "Pagar conta de luz",
  priority: "high",
  dueDate: today,
  dueTime: "20:30",
  money: expenseOf(18740, "housing"),
});

const change = (task = payElectricity, ...kinds: TaskChange["kinds"]): TaskChange => ({
  task,
  kinds,
  origin: "person",
});

const adapters: Array<[string, () => Promise<TaskRepository>]> = [
  ["SQLite em memória", async () => new SqliteTaskRepository(await TestDatabase.create(), clock)],
  ["memória", async () => new InMemoryTaskRepository()],
];

describe.each(adapters)("TaskRepository (%s)", (_name, createAdapter) => {
  it("devolve as tarefas gravadas, iguais, com valor ou sem", async () => {
    const tasks = await createAdapter();
    const plain = makeTask({ id: "plain" });

    await tasks.record([change(payElectricity, "created"), change(plain, "created")]);

    expect(await tasks.list()).toEqual([payElectricity, plain]);
  });

  it("grava de novo a mesma tarefa sem duplicar", async () => {
    const tasks = await createAdapter();
    await tasks.record([change(payElectricity, "created")]);

    await tasks.record([
      change({ ...payElectricity, status: "closed", closedDate: today }, "closed"),
    ]);

    expect(await tasks.list()).toMatchObject([{ status: "closed", closedDate: today }]);
  });

  it("não lista a tarefa removida", async () => {
    const tasks = await createAdapter();
    await tasks.record([change(payElectricity, "created")]);

    await tasks.record([change(payElectricity, "removed")]);

    expect(await tasks.list()).toEqual([]);
  });
});

describe("TaskRepository (SQLite em memória): o que só o banco faz", () => {
  async function setUp() {
    const database = await TestDatabase.create();
    return {
      database,
      tasks: new SqliteTaskRepository(database, clock),
      events: new SqliteTaskEventRepository(database),
    };
  }

  it("guarda, junto da tarefa, o que aconteceu, por quem e quando", async () => {
    const { tasks, events } = await setUp();

    await tasks.record([{ task: payElectricity, kinds: ["created", "closed"], origin: "chat" }]);
    await tasks.record([change(payElectricity, "removed")]);

    const happenedAt = clock.now().toISOString();
    expect(await events.listAfter(0)).toEqual([
      { sequence: 1, taskId: "task-1", kind: "created", origin: "chat", happenedAt },
      { sequence: 2, taskId: "task-1", kind: "closed", origin: "chat", happenedAt },
      { sequence: 3, taskId: "task-1", kind: "removed", origin: "person", happenedAt },
    ]);
    expect((await events.listAfter(2)).map(({ kind }) => kind)).toEqual(["removed"]);
    expect((await events.listOfTask("task-1")).map(({ sequence }) => sequence)).toEqual([3, 2, 1]);
  });

  it("se uma mudança falha, nenhuma fica: nem tarefa, nem evento", async () => {
    const { tasks, events } = await setUp();
    const impossible = { ...makeTask({ id: "bad" }), status: "closed" as const };

    await expect(
      tasks.record([change(payElectricity, "created"), change(impossible, "created")]),
    ).rejects.toThrow();

    expect([await tasks.list(), await events.listAfter(0)]).toEqual([[], []]);
  });

  it("marca a exclusão em vez de apagar a linha", async () => {
    const { database, tasks } = await setUp();

    await tasks.record([change(payElectricity, "created")]);
    await tasks.record([change(payElectricity, "removed")]);

    expect(await database.queryAll("SELECT deleted_at FROM tasks")).toEqual([
      { deleted_at: clock.now().toISOString() },
    ]);
  });

  it("recusa, em voz alta, uma linha que quebra a regra", async () => {
    const { database, tasks } = await setUp();
    await database.run(
      `INSERT INTO tasks (id, title, status, priority, due_time, updated_at)
       VALUES ('bad-time', 'Ligar para a mãe', 'open', 'medium', '20:30', 'agora')`,
    );

    await expect(tasks.list()).rejects.toThrow();
  });
});
