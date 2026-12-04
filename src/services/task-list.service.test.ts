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
