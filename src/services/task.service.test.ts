import { describe, expect, it } from "vitest";
import { FixedClock } from "../infra/fixed-clock";
import { InMemoryTaskRepository, type TaskRepository } from "../repositories/task.repository";
import { type NewTaskInput, newTaskSchema } from "../schemas/task.schema";
import { taskCatalog } from "../schemas/task-catalog.schema";
import { type TaskRequest, TaskService } from "./task.service";

/** Uma sexta-feira; o ciclo dela começa no domingo, dia 8. */
const today = "2026-11-13";
const currentCycleStart = "2026-11-08";

const payElectricity: TaskRequest = {
  id: "task-1",
  title: "Pagar conta de luz",
  priority: "high",
  dueDate: "2026-11-14",
  placement: "cycle",
  money: null,
};

/** O service de verdade, com as tarefas em memória e o dia fixo. */
function setUp(tasks: TaskRepository = new InMemoryTaskRepository()) {
  const taskService = new TaskService(tasks, new FixedClock(today));
  const saved = () => tasks.list();
  return { taskService, saved };
}

function storedTask(overrides: Partial<NewTaskInput> = {}) {
  return newTaskSchema.parse({ id: "task-1", title: "Pagar conta de luz", ...overrides });
}

describe("createTask", () => {
  it("grava a tarefa no ciclo de hoje e devolve a tarefa", async () => {
    const { taskService, saved } = setUp();

    const task = await taskService.createTask(payElectricity);

    expect(task.id).toBe("task-1");
    expect(await saved()).toEqual([
      {
        id: "task-1",
        title: "Pagar conta de luz",
        stage: "todo",
        priority: "high",
        dueDate: "2026-11-14",
        dueTime: null,
        cycleStart: currentCycleStart,
        money: null,
        doneDate: null,
      },
    ]);
  });

  it("grava o horário do dia junto do prazo", async () => {
    const { taskService, saved } = setUp();

    await taskService.createTask({ ...payElectricity, dueTime: "20:30" });

    expect(await saved()).toMatchObject([{ dueDate: "2026-11-14", dueTime: "20:30" }]);
  });

  it("no backlog, a tarefa fica sem ciclo", async () => {
    const { taskService, saved } = setUp();

    await taskService.createTask({ ...payElectricity, placement: "backlog" });

    expect(await saved()).toMatchObject([{ cycleStart: null }]);
  });

  it("sem prioridade informada, usa a média", async () => {
    const { taskService, saved } = setUp();
    const { priority: _notInformed, ...withoutPriority } = payElectricity;

    await taskService.createTask(withoutPriority);

    expect(await saved()).toMatchObject([{ priority: "medium" }]);
  });

  it.each([
    ["a pagar", "expense"],
    ["a receber", "income"],
  ] as const)("grava a tarefa com valor %s", async (_name, direction) => {
    const { taskService, saved } = setUp();
    const money = { amountInCents: 12000, direction, envelopeId: null };

    await taskService.createTask({ ...payElectricity, money });

    expect(await saved()).toMatchObject([{ money }]);
  });

  it.each([
    ["sem título", { title: "  " }, "title-required"],
    ["com um prazo que não existe", { dueDate: "2026-02-30" }, "invalid-date"],
    ["com um horário que não existe", { dueTime: "25:00" }, "invalid-time"],
    ["com horário e sem prazo", { dueDate: null, dueTime: "20:30" }, "time-needs-due-date"],
    [
      "com valor zero",
      { money: { amountInCents: 0, direction: "expense", envelopeId: null } },
      "invalid-amount",
    ],
    [
      "a receber com envelope",
      { money: { amountInCents: 100, direction: "income", envelopeId: "groceries" } },
      "envelope-only-for-expense",
    ],
  ] as const)("recusa a tarefa %s e não grava nada", async (_name, change, reason) => {
    const { taskService, saved } = setUp();

    await expect(taskService.createTask({ ...payElectricity, ...change })).rejects.toMatchObject({
      reason,
    });
    expect(await saved()).toEqual([]);
  });

  it("a tarefa já feita nasce concluída hoje, no ciclo de hoje, mesmo pedida para o backlog", async () => {
    const { taskService, saved } = setUp();

    await taskService.createTask({
      ...payElectricity,
      dueDate: "2026-11-12",
      placement: "backlog",
      done: true,
    });

    expect(await saved()).toMatchObject([
      { stage: "done", doneDate: today, cycleStart: currentCycleStart, dueDate: "2026-11-12" },
    ]);
  });

  it("sem dizer que já foi feita, a tarefa nasce em A fazer", async () => {
    const { taskService, saved } = setUp();

    await taskService.createTask({ ...payElectricity, done: false });

    expect(await saved()).toMatchObject([{ stage: "todo", doneDate: null }]);
  });

  it("o mesmo pedido repetido deixa uma tarefa só", async () => {
    const { taskService, saved } = setUp();

    await taskService.createTask(payElectricity);
    await taskService.createTask(payElectricity);

    expect(await saved()).toHaveLength(1);
  });

  it("falha do banco não vira recusa: o erro continua sendo lançado", async () => {
    const { taskService } = setUp(
      Object.assign(new InMemoryTaskRepository(), {
        save: async () => {
          throw new Error("banco indisponível");
        },
      }),
    );

    await expect(taskService.createTask(payElectricity)).rejects.toThrow("banco indisponível");
  });
});

describe("createTasks", () => {
  const callDentist: TaskRequest = {
    id: "task-2",
    title: "Ligar para a dentista",
    dueDate: null,
    placement: "backlog",
    money: null,
  };

  it("grava todas as tarefas, no lugar de cada uma", async () => {
    const { taskService, saved } = setUp();

    const tasks = await taskService.createTasks([payElectricity, callDentist]);

    expect(tasks.map((task) => task.id)).toEqual(["task-1", "task-2"]);
    expect(await saved()).toMatchObject([
      { id: "task-1", cycleStart: currentCycleStart },
      { id: "task-2", cycleStart: null },
    ]);
  });

  it("se uma tarefa não vale, nenhuma é gravada", async () => {
    const { taskService, saved } = setUp();

    await expect(
      taskService.createTasks([payElectricity, { ...callDentist, title: " " }]),
    ).rejects.toMatchObject({ reason: "title-required" });
    expect(await saved()).toEqual([]);
  });
});

describe("TaskService: ciclo e backlog", () => {
  function withTask(overrides: Partial<NewTaskInput> = {}) {
    return setUp(new InMemoryTaskRepository([storedTask(overrides)]));
  }

  it("puxa uma tarefa do backlog para o ciclo", async () => {
    const { taskService, saved } = withTask();

    await taskService.pullToCycle("task-1");

    expect(await saved()).toMatchObject([{ cycleStart: currentCycleStart }]);
  });

  it("volta ao backlog em A fazer quando estava em Fazendo", async () => {
    const { taskService, saved } = withTask({ cycleStart: currentCycleStart, stage: "doing" });

    await taskService.moveToBacklog("task-1");

    expect(await saved()).toMatchObject([{ cycleStart: null, stage: "todo" }]);
  });

  it("não move uma tarefa feita para o backlog", async () => {
    const { taskService, saved } = withTask({
      cycleStart: currentCycleStart,
      stage: "done",
      doneDate: today,
    });

    await expect(taskService.moveToBacklog("task-1")).rejects.toMatchObject({
      reason: "done-task-stays-in-cycle",
    });
    expect(await saved()).toMatchObject([{ cycleStart: currentCycleStart }]);
  });

  it("o horário continua quando a tarefa muda de lugar", async () => {
    const { taskService, saved } = withTask({
      dueDate: "2026-11-14",
      dueTime: "20:30",
      cycleStart: currentCycleStart,
    });

    await taskService.moveToBacklog("task-1");

    expect(await saved()).toMatchObject([{ dueTime: "20:30" }]);
  });

  it("recusa puxar uma tarefa que não existe", async () => {
    const { taskService } = withTask();

    await expect(taskService.pullToCycle("other")).rejects.toMatchObject({
      reason: "task-not-found",
    });
  });

  it("apaga a tarefa", async () => {
    const { taskService, saved } = withTask();

    await taskService.remove("task-1");

    expect(await saved()).toEqual([]);
  });
});

describe("TaskService e o catálogo", () => {
  it("só oferece o que o service sabe fazer", () => {
    const { taskService } = setUp();

    expect(taskCatalog.filter((entry) => typeof taskService[entry.name] !== "function")).toEqual(
      [],
    );
  });
});
