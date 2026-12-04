import { describe, expect, it } from "vitest";
import { ValidationError } from "../helpers/application-error";
import { parseWith } from "./_schema.base";
import { type NewTaskInput, newTaskSchema, type Task, taskSchema } from "./task.schema";

const today = "2026-11-13";
/** O domingo que começa o ciclo de hoje. */
const currentCycleStart = "2026-11-08";

function makeTask(overrides: Partial<NewTaskInput> = {}): Task {
  return parseWith(newTaskSchema, { id: "task-1", title: "Pagar conta de luz", ...overrides });
}

function reasonOf(action: () => unknown): string | undefined {
  try {
    action();
  } catch (error) {
    return error instanceof ValidationError ? error.reason : undefined;
  }
  return undefined;
}

describe("Task: criar", () => {
  it("nasce em A fazer, com prioridade média e no backlog", () => {
    const task = makeTask();

    expect([task.stage, task.priority, task.cycleStart]).toEqual(["todo", "medium", null]);
  });

  it("guarda o título sem espaços nas pontas", () => {
    expect(makeTask({ title: "  Pagar a internet  " }).title).toBe("Pagar a internet");
  });

  it("recusa título vazio ou só com espaços", () => {
    expect(reasonOf(() => makeTask({ title: "   " }))).toBe("title-required");
  });

  it("recusa valor zero ou com fração de centavo", () => {
    const zero = { amountInCents: 0, direction: "expense", envelopeId: null } as const;
    const fractional = { amountInCents: 10.5, direction: "expense", envelopeId: null } as const;

    expect([
      reasonOf(() => makeTask({ money: zero })),
      reasonOf(() => makeTask({ money: fractional })),
    ]).toEqual(["invalid-amount", "invalid-amount"]);
  });

  it("aceita envelope só para valor a pagar", () => {
    const incomeWithEnvelope = {
      amountInCents: 60000,
      direction: "income",
      envelopeId: "housing",
    } as const;

    expect(reasonOf(() => makeTask({ money: incomeWithEnvelope }))).toBe(
      "envelope-only-for-expense",
    );
  });

  it("recusa prazo que não é uma data", () => {
    expect(reasonOf(() => makeTask({ dueDate: "2026-02-30" }))).toBe("invalid-date");
  });
});

describe("Task: horário", () => {
  it("guarda o horário do dia, em 24 horas, junto do prazo", () => {
    const task = makeTask({ dueDate: "2026-11-14", dueTime: "20:30" });

    expect(task).toMatchObject({ dueDate: "2026-11-14", dueTime: "20:30" });
  });

  it("sem horário, a tarefa não tem horário", () => {
    expect(makeTask({ dueDate: "2026-11-14" }).dueTime).toBeNull();
  });

  it.each(["00:00", "09:05", "23:59"])("aceita %s", (time) => {
    expect(makeTask({ dueDate: "2026-11-14", dueTime: time }).dueTime).toBe(time);
  });

  it.each(["24:00", "20:60", "9:30", "20h30", "20:30:00", "", "ontem"])(
    "recusa o horário %j",
    (time) => {
      expect(reasonOf(() => makeTask({ dueDate: "2026-11-14", dueTime: time }))).toBe(
        "invalid-time",
      );
    },
  );

  it("recusa horário sem prazo", () => {
    expect(reasonOf(() => makeTask({ dueTime: "20:30" }))).toBe("time-needs-due-date");
  });
});

describe("Task: registro", () => {
  it("reconstrói a mesma tarefa que foi gravada", () => {
    const original = makeTask({
      cycleStart: currentCycleStart,
      dueDate: today,
      priority: "high",
      stage: "doing",
    });

    expect(parseWith(taskSchema, { ...original })).toEqual(original);
  });

  it("recusa um snapshot inconsistente: Feito sem data de conclusão", () => {
    const inconsistent = { ...makeTask(), stage: "done" };

    expect(reasonOf(() => parseWith(taskSchema, inconsistent))).toBe("done-date-mismatch");
  });

  it("recusa um ciclo que não começa no domingo", () => {
    expect(reasonOf(() => makeTask({ cycleStart: "2026-11-09" }))).toBe(
      "cycle-must-start-on-sunday",
    );
  });
});
