import { describe, expect, it } from "vitest";
import { Cycle } from "../domain/tasks/cycle";
import { Task } from "../domain/tasks/task";
import { TestDatabase } from "../infra/database/test-database";
import { FixedClock } from "../infra/fixed-clock";
import {
  createFakeTasksRepository,
  createSqliteTasksRepository,
  type TasksRepository,
} from "./tasks";

const today = "2026-11-13";
const clock = new FixedClock(today);
const currentCycle = Cycle.containing(today);

const payElectricityBill = Task.create({
  id: "task-1",
  title: "Pagar conta de luz",
  priority: "high",
  dueDate: today,
  dueTime: "20:30",
  cycle: currentCycle,
  money: { amountInCents: 18740, direction: "expense", envelopeId: "housing" },
});

const adapters: Array<[string, () => Promise<TasksRepository>]> = [
  [
    "SQLite em memória",
    async () => createSqliteTasksRepository(await TestDatabase.create(), clock),
  ],
  ["fake", async () => createFakeTasksRepository()],
];

describe.each(adapters)("TasksRepository (%s)", (_name, createAdapter) => {
  it("devolve a tarefa que foi gravada, igual", async () => {
    const tasksRepository = await createAdapter();

    await tasksRepository.save(payElectricityBill);

    const [stored] = await tasksRepository.list();
    expect(stored?.toRecord()).toEqual(payElectricityBill.toRecord());
  });

  it("grava de novo a mesma tarefa sem duplicar", async () => {
    const tasksRepository = await createAdapter();
    await tasksRepository.save(payElectricityBill);

    await tasksRepository.save(payElectricityBill.toggleDone(today));

    const stored = await tasksRepository.list();
    expect(stored.map((task) => task.stage)).toEqual(["done"]);
  });

  it("não lista a tarefa removida", async () => {
    const tasksRepository = await createAdapter();
    await tasksRepository.save(payElectricityBill);

    await tasksRepository.remove(payElectricityBill.id);

    expect(await tasksRepository.list()).toEqual([]);
  });

  it("guarda tarefa sem valor, sem prazo e no backlog", async () => {
    const tasksRepository = await createAdapter();
    const plain = Task.create({ id: "task-2", title: "Cancelar o streaming" });

    await tasksRepository.save(plain);

    const [stored] = await tasksRepository.list();
    expect(stored?.toRecord()).toEqual(plain.toRecord());
  });
});

describe("TasksRepository (SQLite em memória): o que só o banco faz", () => {
  it("marca a exclusão em vez de apagar a linha", async () => {
    const database = await TestDatabase.create();
    const tasksRepository = createSqliteTasksRepository(database, clock);
    await tasksRepository.save(payElectricityBill);

    await tasksRepository.remove(payElectricityBill.id);

    const rows = await database.queryAll<{ deleted_at: string | null }>(
      "SELECT deleted_at FROM tasks",
    );
    expect(rows[0]?.deleted_at).not.toBeNull();
  });

  it("registra quando a tarefa foi gravada", async () => {
    const database = await TestDatabase.create();
    const tasksRepository = createSqliteTasksRepository(database, clock);

    await tasksRepository.save(payElectricityBill);

    const rows = await database.queryAll<{ updated_at: string }>("SELECT updated_at FROM tasks");
    expect(rows[0]?.updated_at).toBe(clock.now().toISOString());
  });

  it("lê uma linha antiga, de antes do horário existir, como tarefa sem horário", async () => {
    const database = await TestDatabase.create();
    await database.run(
      `INSERT INTO tasks (id, title, stage, priority, due_date, updated_at)
       VALUES ('old', 'Pagar a internet', 'todo', 'medium', '2026-11-14', 'agora')`,
    );
    const tasksRepository = createSqliteTasksRepository(database, clock);

    const [stored] = await tasksRepository.list();

    expect(stored?.toRecord()).toMatchObject({ dueDate: "2026-11-14", dueTime: null });
  });

  it("recusa uma linha com horário e sem prazo", async () => {
    const database = await TestDatabase.create();
    await database.run(
      `INSERT INTO tasks (id, title, stage, priority, due_time, updated_at)
       VALUES ('bad-time', 'Ligar para a mãe', 'todo', 'medium', '20:30', 'agora')`,
    );
    const tasksRepository = createSqliteTasksRepository(database, clock);

    await expect(tasksRepository.list()).rejects.toThrow();
  });

  it("recusa, em voz alta, uma linha que quebra a regra", async () => {
    const database = await TestDatabase.create();
    await database.run(
      `INSERT INTO tasks (id, title, stage, priority, updated_at) VALUES ('bad', '   ', 'todo', 'medium', 'agora')`,
    );
    const tasksRepository = createSqliteTasksRepository(database, clock);

    await expect(tasksRepository.list()).rejects.toThrow();
  });
});
