import { describe, expect, it } from "vitest";
import { type NewTaskInput, newTaskSchema, type Task } from "../schemas/task.schema";
import { AgendaService } from "./agenda.service";

const today = "2026-11-13";
const currentCycleStart = "2026-11-08";
const agendaService = new AgendaService();

function taskDueOn(id: string, dueDate: string | null, extra: Partial<NewTaskInput> = {}): Task {
  return newTaskSchema.parse({
    id,
    title: `Tarefa ${id}`,
    dueDate,
    cycleStart: currentCycleStart,
    ...extra,
  });
}

function agendaOf(...tasks: Task[]) {
  return agendaService.of(tasks, today);
}

const done = { stage: "done", doneDate: today } as const;

describe("Agenda: para hoje", () => {
  it("junta as de prazo vencido ou de hoje e as que estão em Fazendo, por prazo", () => {
    const overdue = taskDueOn("overdue", "2026-11-10");
    const dueToday = taskDueOn("today", today);
    const doing = taskDueOn("doing", null, { stage: "doing" });
    const later = taskDueOn("later", "2026-11-14");

    const ids = agendaOf(later, dueToday, doing, overdue).focusTasks.map((task) => task.id);

    expect(ids).toEqual(["overdue", "today", "doing"]);
  });

  it("não mostra tarefa concluída, mesmo vencida", () => {
    expect(agendaOf(taskDueOn("done", "2026-11-10", done)).focusTasks).toEqual([]);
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
    const doingTomorrow = taskDueOn("doing", "2026-11-14", { stage: "doing" });

    expect(agendaOf(doingTomorrow).upcomingTasks).toEqual([]);
  });
});

describe("Agenda: a pagar em 7 dias", () => {
  const expenseOf = (
    id: string,
    dueDate: string | null,
    amountInCents: number,
    extra: Partial<NewTaskInput> = {},
  ) =>
    taskDueOn(id, dueDate, {
      money: { amountInCents, direction: "expense", envelopeId: null },
      ...extra,
    });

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
    const finished = expenseOf("done", "2026-11-14", 9999, done);

    expect(agendaOf(later, noDueDate, income, finished).amountDueSoonInCents).toBe(0);
  });
});

describe("AgendaService.isDueSoon", () => {
  it.each([
    ["2026-11-01", true],
    ["2026-11-13", true],
    ["2026-11-20", true],
    ["2026-11-21", false],
    [null, false],
  ])("o prazo %s: vencido ou dentro de 7 dias? %s", (dueDate, expected) => {
    expect(agendaService.isDueSoon(dueDate, today)).toBe(expected);
  });
});

describe("AgendaService: atrasada", () => {
  it("não está atrasada com prazo hoje", () => {
    expect(agendaService.isOverdue(taskDueOn("a", today), today)).toBe(false);
  });

  it("está atrasada 1 dia com prazo ontem, mesmo em Fazendo", () => {
    const doing = taskDueOn("a", "2026-11-12", { stage: "doing" });

    expect(agendaService.overdueDays(doing, today)).toBe(1);
  });

  it("não está atrasada se já está feita", () => {
    expect(agendaService.isOverdue(taskDueOn("a", "2026-11-12", done), today)).toBe(false);
  });

  it("não fica atrasada sem prazo", () => {
    expect(agendaService.isOverdue(taskDueOn("a", null), today)).toBe(false);
  });

  it("conta os dias de atraso", () => {
    expect(agendaService.overdueDays(taskDueOn("a", "2026-11-11"), today)).toBe(2);
  });
});
