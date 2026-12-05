import { describe, expect, it } from "vitest";
import { type NewTaskInput, newTaskSchema, type Task } from "../../../../schemas/task.schema";
import { CycleService } from "../../../../services/cycle.service";
import { TodayAgenda } from "./today-agenda";

const today = "2026-11-13";
const currentCycle = new CycleService().containing(today);

function taskDueOn(id: string, dueDate: string | null, extra: Partial<NewTaskInput> = {}) {
  return newTaskSchema.parse({
    id,
    title: `Tarefa ${id}`,
    dueDate,
    cycleStart: currentCycle.start,
    ...extra,
  });
}

function agendaOf(...tasks: Task[]) {
  return new TodayAgenda(tasks, today);
}

describe("TodayAgenda: linhas de para hoje", () => {
  it("descreve a linha: prazo, prioridade e valor", () => {
    const overdueBill = taskDueOn("bill", "2026-11-11", {
      priority: "high",
      money: { amountInCents: 18740, direction: "expense", envelopeId: null },
    });

    expect(agendaOf(overdueBill).toFocusRowViews()).toEqual([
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
    const [row] = agendaOf(taskDueOn("a", today)).toFocusRowViews();

    expect(row?.chips).toEqual([{ text: "Hoje", tone: "near" }]);
  });
});

describe("TodayAgenda: o horário", () => {
  it("mostra o horário junto do dia, em para hoje e nos próximos 7 dias", () => {
    const [focus] = agendaOf(taskDueOn("a", today, { dueTime: "20:30" })).toFocusRowViews();
    const [upcoming] = agendaOf(
      taskDueOn("b", "2026-11-14", { dueTime: "09:00" }),
    ).toUpcomingRowViews();

    expect(focus?.chips).toEqual([{ text: "Hoje · 20:30", tone: "near" }]);
    expect(upcoming?.dayText).toBe("Amanhã · 09:00");
  });
});

describe("TodayAgenda: linhas dos próximos 7 dias", () => {
  it("mostra o dia e o valor, com + nas entradas", () => {
    const salary = taskDueOn("salary", "2026-11-14", {
      money: { amountInCents: 620000, direction: "income", envelopeId: null },
    });
    const noMoney = taskDueOn("plain", "2026-11-15");

    expect(agendaOf(salary, noMoney).toUpcomingRowViews()).toEqual([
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
