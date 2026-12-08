import { describe, expect, it } from "vitest";
import type { Agenda, DatedTask } from "@/controllers/task.controller";
import { type NewTaskInput, newTaskSchema } from "@/schemas/task.schema";
import { todayAgendaView } from "./use-today-page";

const today = "2026-11-13";

/** Uma tarefa como o controller entrega, com o atraso já calculado. */
function taskDueOn(
  id: string,
  dueDate: string | null,
  extra: Partial<NewTaskInput> = {},
  overdueDays: number | null = null,
): DatedTask {
  const task = newTaskSchema.parse({ id, title: `Tarefa ${id}`, dueDate, ...extra });
  return { ...task, overdueDays };
}

function viewOf(agenda: Partial<Agenda>) {
  return todayAgendaView(
    { focusTasks: [], upcomingTasks: [], amountDueSoonInCents: 0, ...agenda },
    today,
  );
}

describe("todayAgendaView: linhas de para hoje", () => {
  it("descreve a linha: prazo, prioridade e valor", () => {
    const overdueBill = taskDueOn(
      "bill",
      "2026-11-11",
      {
        priority: "high",
        money: { amountInCents: 18740, direction: "expense", envelopeId: null },
      },
      2,
    );

    expect(viewOf({ focusTasks: [overdueBill] }).focusRows).toEqual([
      {
        id: "bill",
        title: "Tarefa bill",
        stage: "todo",
        chips: [
          { text: "Atrasada 2 dias", tone: "neg" },
          { text: "Alta", tone: "near" },
        ],
        money: { amountText: "R$ 187,40", label: "a pagar", direction: "expense" },
      },
    ]);
  });

  it("destaca em amarelo o que vence hoje", () => {
    const [row] = viewOf({ focusTasks: [taskDueOn("a", today)] }).focusRows;

    expect(row?.chips).toEqual([{ text: "Hoje", tone: "near" }]);
  });
});

describe("todayAgendaView: o horário", () => {
  it("mostra o horário junto do dia, em para hoje e nos próximos 7 dias", () => {
    const { focusRows, upcomingRows } = viewOf({
      focusTasks: [taskDueOn("a", today, { dueTime: "20:30" })],
      upcomingTasks: [taskDueOn("b", "2026-11-14", { dueTime: "09:00" })],
    });
    const [focus] = focusRows;
    const [upcoming] = upcomingRows;

    expect(focus?.chips).toEqual([{ text: "Hoje · 20:30", tone: "near" }]);
    expect(upcoming?.dayText).toBe("Amanhã · 09:00");
  });
});

describe("todayAgendaView: linhas dos próximos 7 dias", () => {
  it("mostra o dia e o valor, com + nas entradas", () => {
    const salary = taskDueOn("salary", "2026-11-14", {
      money: { amountInCents: 620000, direction: "income", envelopeId: null },
    });
    const noMoney = taskDueOn("plain", "2026-11-15");

    expect(viewOf({ upcomingTasks: [salary, noMoney] }).upcomingRows).toEqual([
      {
        id: "salary",
        title: "Tarefa salary",
        dayText: "Amanhã",
        amountText: "+R$ 6.200,00",
        direction: "income",
      },
      {
        id: "plain",
        title: "Tarefa plain",
        dayText: "dom, 15 nov",
        amountText: null,
        direction: null,
      },
    ]);
  });
});
