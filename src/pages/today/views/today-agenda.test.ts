import { describe, expect, it } from "vitest";
import { Cycle } from "../../../domain/tasks/cycle";
import { Task } from "../../../domain/tasks/task";
import { TodayAgenda } from "./today-agenda";

const today = "2026-11-13";
const currentCycle = Cycle.containing(today);

function taskDueOn(
  id: string,
  dueDate: string | null,
  extra: Partial<Parameters<typeof Task.create>[0]> = {},
) {
  return Task.create({ id, title: `Pendência ${id}`, dueDate, cycle: currentCycle, ...extra });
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
        title: "Pendência bill",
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

describe("TodayAgenda: linhas dos próximos 7 dias", () => {
  it("mostra o dia e o valor, com + nas entradas", () => {
    const salary = taskDueOn("salary", "2026-11-14", {
      money: { amountInCents: 620000, direction: "income", envelopeId: null },
    });
    const noMoney = taskDueOn("plain", "2026-11-15");

    expect(agendaOf(salary, noMoney).toUpcomingRowViews()).toEqual([
      {
        id: "salary",
        title: "Pendência salary",
        dayText: "Amanhã",
        amountText: "+R$ 6.200,00",
        direction: "income",
      },
      {
        id: "plain",
        title: "Pendência plain",
        dayText: "dom, 15 nov",
        amountText: null,
        direction: null,
      },
    ]);
  });
});
