import { describe, expect, it } from "vitest";
import { type NewTaskInput, newTaskSchema, type Task } from "@/schemas/task.schema";
import { taskDetailView } from "./use-task-detail-sheet";

const today = "2026-11-13";

function makeTask(overrides: Partial<NewTaskInput> = {}): Task {
  return newTaskSchema.parse({ id: "task-1", title: "Pagar conta de luz", ...overrides });
}

describe("taskDetailView", () => {
  it("lista prazo, prioridade, onde está e o valor, e marca a atrasada", () => {
    const late = makeTask({
      dueDate: "2026-11-11",
      money: { amountInCents: 18740, direction: "expense", envelopeId: null },
    });

    const view = taskDetailView(late, today);

    expect(view.rows).toEqual([
      ["Prazo", "qua, 11 nov (atrasada)"],
      ["Prioridade", "Média"],
      ["Onde está", "Backlog"],
      ["Valor", "R$ 187,40 a pagar"],
    ]);
    expect(view.stageOptions.map((option) => option.value)).toEqual(["todo", "done"]);
    expect([view.pullText, view.canMoveToBacklog]).toEqual([
      "Puxar para o ciclo 8 a 14 nov",
      false,
    ]);
  });

  it("mostra o horário no prazo, também quando está atrasada", () => {
    const onTime = makeTask({ dueDate: "2026-11-14", dueTime: "20:30" });
    const late = makeTask({ dueDate: "2026-11-11", dueTime: "09:00" });

    expect(taskDetailView(onTime, today).rows[0]).toEqual(["Prazo", "Amanhã · 20:30"]);
    expect(taskDetailView(late, today).rows[0]).toEqual([
      "Prazo",
      "qua, 11 nov · 09:00 (atrasada)",
    ]);
  });

  it("sem prazo nem valor, mostra só o que a tarefa tem", () => {
    const view = taskDetailView(makeTask(), today);

    expect(view.rows.map(([term]) => term)).toEqual(["Prazo", "Prioridade", "Onde está"]);
    expect(view.rows[0]).toEqual(["Prazo", "Sem prazo"]);
  });
});
