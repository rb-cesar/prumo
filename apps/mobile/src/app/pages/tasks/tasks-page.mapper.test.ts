import { describe, expect, it } from "vitest";
import { today } from "@/tests/freeze-day";
import { backlogTask, listedTask, taskBoardOf } from "@/tests/tasks";
import { type TaskChoice, tasksPageMapper } from "./tasks-page.mapper";

const firstChoice: TaskChoice = { scope: "cycle", stage: "todo", filter: "all" };

const bill = listedTask({
  id: "bill",
  dueDate: "2026-11-11",
  overdueDays: 2,
  priority: "high",
  money: { amountInCents: 18740, direction: "expense", envelopeId: null },
});
const done = listedTask({
  id: "done",
  stage: "done",
  doneDate: today,
  dueDate: today,
  money: { amountInCents: 60000, direction: "income", envelopeId: null },
});
const later = backlogTask({ id: "later" });

const viewOf = (choice: Partial<TaskChoice> = {}) =>
  tasksPageMapper.toView(taskBoardOf([bill, done, later]), { ...firstChoice, ...choice });

describe("tasksPageMapper", () => {
  it("conta o ciclo, o backlog e cada etapa", () => {
    expect(viewOf().counts).toEqual({ cycle: 2, backlog: 1, todo: 1, doing: 0, done: 1 });
  });

  it.each([
    [{}, ["bill"]],
    [{ stage: "done" }, ["done"]],
    [{ scope: "backlog" }, ["later"]],
    [{ filter: "high" }, ["bill"]],
    [{ scope: "backlog", filter: "money" }, []],
  ] as const)("com %j mostra %j", (choice, ids) => {
    expect(viewOf(choice).rows.map((row) => row.id)).toEqual(ids);
  });

  it("mostra o atraso, a prioridade alta e o valor a pagar", () => {
    const [row] = viewOf().rows;

    expect(row?.chips).toEqual([
      { text: "Atrasada 2 dias", tone: "neg" },
      { text: "Alta", tone: "near" },
    ]);
    expect(row?.money).toEqual({
      amountText: "R$ 187,40",
      label: "a pagar",
      direction: "expense",
    });
  });

  it("na feita, esconde o prazo e troca o rótulo do valor", () => {
    const [row] = viewOf({ stage: "done" }).rows;

    expect([row?.isDone, row?.chips, row?.money?.label]).toEqual([true, [], "recebido"]);
  });

  it("diz o que fazer quando não há linhas", () => {
    expect(viewOf({ stage: "doing" }).emptyText.title).toBe("Nada em andamento");
  });
});
