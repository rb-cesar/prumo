import { describe, expect, it } from "vitest";
import { type NewTaskInput, newTaskSchema, type Task } from "../schemas/task.schema";
import { CycleService } from "./cycle.service";
import { TaskListService } from "./task-list.service";

const today = "2026-11-13";
const currentCycle = new CycleService().containing(today);
const taskListService = new TaskListService();

function makeTask(overrides: Partial<NewTaskInput> = {}): Task {
  return newTaskSchema.parse({ id: "task-1", title: "Pagar conta de luz", ...overrides });
}

function idsOf(tasks: readonly Task[]): string[] {
  return tasks.map((task) => task.id);
}

describe("TaskListService: recortes", () => {
  it("separa o ciclo atual do backlog", () => {
    const inCycle = makeTask({ id: "a", cycleStart: currentCycle.start });
    const inBacklog = makeTask({ id: "b" });
    const tasks = [inCycle, inBacklog];

    expect([
      idsOf(taskListService.inCycle(tasks, currentCycle)),
      idsOf(taskListService.inBacklog(tasks)),
    ]).toEqual([["a"], ["b"]]);
  });

  it("separa por etapa", () => {
    const todo = makeTask({ id: "todo", cycleStart: currentCycle.start });
    const done = makeTask({
      id: "done",
      cycleStart: currentCycle.start,
      stage: "done",
      doneDate: today,
    });

    const tasks = taskListService.inCycle([todo, done], currentCycle);

    expect([
      taskListService.inStage(tasks, "todo").length,
      taskListService.inStage(tasks, "done").length,
    ]).toEqual([1, 1]);
  });

  it("filtra por valor e por prioridade alta", () => {
    const plain = makeTask({ id: "plain" });
    const withMoney = makeTask({
      id: "money",
      money: { amountInCents: 100, direction: "expense", envelopeId: null },
    });
    const high = makeTask({ id: "high", priority: "high" });
    const tasks = [plain, withMoney, high];

    expect([
      idsOf(taskListService.matching(tasks, "money")),
      idsOf(taskListService.matching(tasks, "high")),
      idsOf(taskListService.matching(tasks, "all")),
    ]).toEqual([["money"], ["high"], ["plain", "money", "high"]]);
  });

  it("encadeia os recortes e na ordem da lista a de prioridade alta vem antes", () => {
    const normal = makeTask({ id: "normal", cycleStart: currentCycle.start });
    const high = makeTask({ id: "high", cycleStart: currentCycle.start, priority: "high" });

    const shown = taskListService.inListOrder(
      taskListService.inStage(taskListService.inCycle([normal, high], currentCycle), "todo"),
    );

    expect(idsOf(shown)).toEqual(["high", "normal"]);
  });

  it("não altera a lista original ao recortar", () => {
    const tasks = [makeTask({ id: "b" }), makeTask({ id: "a", priority: "high" })];

    taskListService.inBacklog(tasks);
    taskListService.inListOrder(tasks);

    expect(idsOf(tasks)).toEqual(["b", "a"]);
  });
});

describe("TaskListService.inListOrder", () => {
  it("ordena por prazo e deixa as sem prazo por último", () => {
    const withoutDue = makeTask({ id: "a" });
    const later = makeTask({ id: "b", dueDate: "2026-11-20" });
    const sooner = makeTask({ id: "c", dueDate: "2026-11-14" });

    expect(idsOf(taskListService.inListOrder([withoutDue, later, sooner]))).toEqual([
      "c",
      "b",
      "a",
    ]);
  });

  it("desempata pela prioridade: alta, média, baixa", () => {
    const low = makeTask({ id: "low", dueDate: today, priority: "low" });
    const high = makeTask({ id: "high", dueDate: today, priority: "high" });
    const medium = makeTask({ id: "medium", dueDate: today });

    expect(idsOf(taskListService.inListOrder([low, high, medium]))).toEqual([
      "high",
      "medium",
      "low",
    ]);
  });
});

describe("TaskListService.openWithMoney (BR-F10)", () => {
  const money = { amountInCents: 1000, direction: "expense", envelopeId: null } as const;

  it("fica com as abertas que têm valor, por prazo, e as sem prazo por último", () => {
    const tasks = [
      makeTask({ id: "sem-prazo", money }),
      makeTask({ id: "depois", money, dueDate: "2026-11-20" }),
      makeTask({ id: "antes", money, dueDate: "2026-11-14" }),
      makeTask({ id: "sem-valor", dueDate: "2026-11-14" }),
      makeTask({ id: "feita", money, stage: "done", doneDate: today }),
    ];

    expect(idsOf(taskListService.openWithMoney(tasks))).toEqual(["antes", "depois", "sem-prazo"]);
  });
});

describe("TaskListService.boardOf", () => {
  const cycleTask = newTaskSchema.parse({
    id: "luz",
    title: "Luz",
    cycleStart: "2026-11-08",
    dueDate: "2026-11-11",
  });
  const doneTask = newTaskSchema.parse({
    id: "feira",
    title: "Feira",
    cycleStart: "2026-11-08",
    stage: "done",
    doneDate: "2026-11-12",
  });
  const backlogTask = newTaskSchema.parse({ id: "passaporte", title: "Passaporte" });
  const tasks = [cycleTask, doneTask, backlogTask];
  const choice = { scope: "cycle", stage: "todo", filter: "all" } as const;

  it("conta o ciclo e o backlog e lista só o que foi escolhido, com o atraso", () => {
    const board = new TaskListService().boardOf(tasks, "2026-11-13", choice);

    expect(board).toMatchObject({
      today: "2026-11-13",
      cycleLabel: "8 a 14 nov",
      counts: { cycle: 2, backlog: 1, todo: 1, doing: 0, done: 1 },
      tasks: [{ id: "luz", overdueDays: 2 }],
    });
  });

  it("no backlog, ignora a etapa", () => {
    const board = new TaskListService().boardOf(tasks, "2026-11-13", {
      ...choice,
      scope: "backlog",
      stage: "done",
    });

    expect(board.tasks.map((task) => task.id)).toEqual(["passaporte"]);
  });

  it("diz o ciclo em que a tarefa aberta nos detalhes está", () => {
    const service = new TaskListService();

    expect(service.detailOf(tasks, "luz", "2026-11-16")).toMatchObject({
      cycleLabel: "8 a 14 nov",
      currentCycleLabel: "15 a 21 nov",
    });
    expect(service.detailOf(tasks, "passaporte", "2026-11-13")?.cycleLabel).toBeNull();
    expect(service.detailOf(tasks, "sumiu", "2026-11-13")).toBeNull();
  });
});
