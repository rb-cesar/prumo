import { describe, expect, it } from "vitest";
import { Agenda } from "./agenda";
import { Cycle } from "./cycle";
import { Task } from "./task";

const today = "2026-11-13";
const currentCycle = Cycle.containing(today);

function taskDueOn(
  id: string,
  dueDate: string | null,
  extra: Partial<Parameters<typeof Task.create>[0]> = {},
) {
  return Task.create({ id, title: `Tarefa ${id}`, dueDate, cycle: currentCycle, ...extra });
}

function agendaOf(...tasks: Task[]) {
  return new Agenda(tasks, today);
}

describe("Agenda: para hoje", () => {
  it("junta as de prazo vencido ou de hoje e as que estão em Fazendo, por prazo", () => {
    const overdue = taskDueOn("overdue", "2026-11-10");
    const dueToday = taskDueOn("today", today);
    const doing = taskDueOn("doing", null).moveToStage("doing", today);
    const later = taskDueOn("later", "2026-11-14");

    const ids = agendaOf(later, dueToday, doing, overdue).focusTasks.map((task) => task.id);

    expect(ids).toEqual(["overdue", "today", "doing"]);
  });

  it("não mostra tarefa concluída, mesmo vencida", () => {
    const done = taskDueOn("done", "2026-11-10").moveToStage("done", today);

    expect(agendaOf(done).focusTasks).toEqual([]);
  });

  it("não mostra tarefa sem prazo que não está em Fazendo", () => {
    expect(agendaOf(taskDueOn("none", null)).focusTasks).toEqual([]);
  });
});

describe("Agenda: próximos 7 dias", () => {
  it("pega os prazos de amanhã até daqui a 7 dias, por prazo", () => {
    const inEightDays = taskDueOn("far", "2026-11-21");
    const inSevenDays = taskDueOn("seven", "2026-11-20");
    const tomorrow = taskDueOn("tomorrow", "2026-11-14");

    const ids = agendaOf(inEightDays, inSevenDays, tomorrow).upcomingTasks.map((task) => task.id);

    expect(ids).toEqual(["tomorrow", "seven"]);
  });

  it("não repete o que já está em 'Para hoje'", () => {
    const doingTomorrow = taskDueOn("doing", "2026-11-14").moveToStage("doing", today);

    expect(agendaOf(doingTomorrow).upcomingTasks).toEqual([]);
  });
});

describe("Agenda: a pagar em 7 dias", () => {
  const expenseOf = (id: string, dueDate: string | null, amountInCents: number) =>
    taskDueOn(id, dueDate, { money: { amountInCents, direction: "expense", envelopeId: null } });

  it("soma os gastos vencidos e os que vencem na semana", () => {
    const overdue = expenseOf("a", "2026-11-10", 10000);
    const dueSoon = expenseOf("b", "2026-11-20", 2500);

    expect(agendaOf(overdue, dueSoon).amountDueSoonInCents).toBe(12500);
  });

  it("deixa de fora o que vence depois, o que não tem prazo, as entradas e as concluídas", () => {
    const later = expenseOf("later", "2026-11-21", 9999);
    const noDueDate = expenseOf("none", null, 9999);
    const income = taskDueOn("income", "2026-11-14", {
      money: { amountInCents: 9999, direction: "income", envelopeId: null },
    });
    const done = expenseOf("done", "2026-11-14", 9999).moveToStage("done", today);

    expect(agendaOf(later, noDueDate, income, done).amountDueSoonInCents).toBe(0);
  });
});

describe("Agenda.isDueSoon", () => {
  it.each([
    ["2026-11-01", true],
    ["2026-11-13", true],
    ["2026-11-20", true],
    ["2026-11-21", false],
    [null, false],
  ])("o prazo %s: vencido ou dentro de 7 dias? %s", (dueDate, expected) => {
    expect(Agenda.isDueSoon(dueDate, today)).toBe(expected);
  });
});
