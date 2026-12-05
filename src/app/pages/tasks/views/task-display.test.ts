import { describe, expect, it } from "vitest";
import { type NewTaskInput, newTaskSchema, type Task } from "../../../../schemas/task.schema";
import { TaskDisplay } from "./task-display";

const today = "2026-11-13";

function makeTask(overrides: Partial<NewTaskInput> = {}): Task {
  return newTaskSchema.parse({ id: "task-1", title: "Pagar conta de luz", ...overrides });
}

describe("TaskDisplay.toRowView", () => {
  it("mostra o atraso, a prioridade alta e o valor a pagar", () => {
    const late = makeTask({
      dueDate: "2026-11-11",
      priority: "high",
      money: { amountInCents: 18740, direction: "expense", envelopeId: null },
    });

    const view = new TaskDisplay(late).toRowView(today);

    expect(view.chips).toEqual([
      { text: "Atrasada 2 dias", tone: "neg" },
      { text: "Alta", tone: "near" },
    ]);
    expect(view.money).toEqual({ amountText: "R$ 187,40", label: "a pagar", direction: "expense" });
  });

  it("destaca o prazo de hoje sem chamá-lo de atraso", () => {
    const view = new TaskDisplay(makeTask({ dueDate: today })).toRowView(today);

    expect(view.chips).toEqual([{ text: "Hoje", tone: "near" }]);
  });

  it("mostra o horário junto do dia, e não no atraso", () => {
    const todayAtNight = makeTask({ dueDate: today, dueTime: "20:30" });
    const late = makeTask({ dueDate: "2026-11-11", dueTime: "09:00" });

    expect(new TaskDisplay(todayAtNight).toRowView(today).chips).toEqual([
      { text: "Hoje · 20:30", tone: "near" },
    ]);
    expect(new TaskDisplay(late).toRowView(today).chips).toEqual([
      { text: "Atrasada 2 dias", tone: "neg" },
    ]);
  });

  it("esconde prazo e prioridade quando a tarefa está feita", () => {
    const done = makeTask({
      dueDate: "2026-11-11",
      priority: "high",
      stage: "done",
      doneDate: today,
    });

    const view = new TaskDisplay(done).toRowView(today);

    expect([view.isDone, view.chips]).toEqual([true, []]);
  });

  it("troca o rótulo do valor quando a tarefa está feita", () => {
    const received = makeTask({
      money: { amountInCents: 60000, direction: "income", envelopeId: null },
      stage: "done",
      doneDate: today,
    });

    expect(new TaskDisplay(received).toRowView(today).money?.label).toBe("recebido");
  });
});

describe("TaskDisplay.toDetailView", () => {
  it("lista prazo, prioridade, onde está e o valor, e marca a atrasada", () => {
    const late = makeTask({
      dueDate: "2026-11-11",
      money: { amountInCents: 18740, direction: "expense", envelopeId: null },
    });

    const view = new TaskDisplay(late).toDetailView(today);

    expect(view.rows).toEqual([
      ["Prazo", "qua, 11 nov (atrasada)"],
      ["Prioridade", "Média"],
      ["Onde está", "Backlog"],
      ["Valor", "R$ 187,40 a pagar"],
    ]);
    expect([view.isInBacklog, view.canBeDoing, view.canMoveToBacklog]).toEqual([
      true,
      false,
      false,
    ]);
  });

  it("mostra o horário no prazo, também quando está atrasada", () => {
    const onTime = makeTask({ dueDate: "2026-11-14", dueTime: "20:30" });
    const late = makeTask({ dueDate: "2026-11-11", dueTime: "09:00" });

    expect(new TaskDisplay(onTime).toDetailView(today).rows[0]).toEqual([
      "Prazo",
      "Amanhã · 20:30",
    ]);
    expect(new TaskDisplay(late).toDetailView(today).rows[0]).toEqual([
      "Prazo",
      "qua, 11 nov · 09:00 (atrasada)",
    ]);
  });

  it("sem prazo nem valor, mostra só o que a tarefa tem", () => {
    const view = new TaskDisplay(makeTask()).toDetailView(today);

    expect(view.rows.map(([term]) => term)).toEqual(["Prazo", "Prioridade", "Onde está"]);
    expect(view.rows[0]).toEqual(["Prazo", "Sem prazo"]);
  });
});
