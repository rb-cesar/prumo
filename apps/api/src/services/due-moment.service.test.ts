import { createTaskRequestSchema } from "@prumo/shared/schemas/task.schema";
import { describe, expect, it } from "vitest";
import { CycleService } from "./cycle.service.ts";
import { DueMomentService } from "./due-moment.service.ts";

/** Uma quarta-feira; o ciclo dela vai do domingo, 29 de novembro, ao sábado, 5 de dezembro. */
const today = "2026-12-02";

function momentOf(days: number | null, time: string | null = null, onDay = today) {
  return new DueMomentService(new CycleService()).of({ days, time }, onDay);
}

describe("DueMoment: a data", () => {
  it.each([
    [0, "2026-12-02"],
    [1, "2026-12-03"],
    [2, "2026-12-04"],
    [-1, "2026-12-01"],
    [-2, "2026-11-30"],
    [30, "2027-01-01"],
  ])("%s dia(s) a partir de hoje é %s", (days, expected) => {
    expect(momentOf(days).dueDate).toBe(expected);
  });

  it("atravessa a virada do ano", () => {
    expect(momentOf(3, null, "2026-12-30").dueDate).toBe("2027-01-02");
  });

  it("sem dia e sem hora, não há prazo", () => {
    const moment = momentOf(null);

    expect([moment.dueDate, moment.dueTime]).toEqual([null, null]);
  });

  it("só a hora, sem dia dito, vale hoje", () => {
    const moment = momentOf(null, "20:30");

    expect([moment.dueDate, moment.dueTime]).toEqual(["2026-12-02", "20:30"]);
  });

  it("junta o dia e a hora", () => {
    const moment = momentOf(1, "09:00");

    expect([moment.dueDate, moment.dueTime]).toEqual(["2026-12-03", "09:00"]);
  });
});

describe("DueMoment: o que não vale", () => {
  it.each(["25:00", "9:30", "20h30", ""])("ignora a hora %j e mantém o dia", (time) => {
    const moment = momentOf(1, time);

    expect([moment.dueDate, moment.dueTime]).toEqual(["2026-12-03", null]);
  });

  it("hora inválida e sem dia: não há prazo", () => {
    const moment = momentOf(null, "25:00");

    expect([moment.dueDate, moment.dueTime]).toEqual([null, null]);
  });

  it.each([367, -367, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "um dia absurdo, %s, derruba o prazo inteiro, mesmo com hora",
    (days) => {
      const moment = momentOf(days, "20:30");

      expect([moment.dueDate, moment.dueTime]).toEqual([null, null]);
    },
  );
});

describe("DueMoment: o lugar", () => {
  it.each([
    [0, "cycle"],
    [3, "cycle"],
    [-3, "cycle"],
    [4, "backlog"],
    [-4, "backlog"],
    [30, "backlog"],
  ] as const)("%s dia(s) a partir de hoje vai para %s", (days, place) => {
    expect(momentOf(days).placement).toBe(place);
  });

  it("sem prazo, vai para o backlog", () => {
    expect(momentOf(null).placement).toBe("backlog");
  });
});

describe("DueMoment: o resultado cabe numa tarefa", () => {
  it.each([
    [null, null],
    [null, "20:30"],
    [0, null],
    [1, "09:00"],
    [-2, "23:59"],
    [400, "10:00"],
    [1, "25:00"],
  ] as const)("dias %s e hora %s sempre dão uma tarefa válida", (days, time) => {
    const moment = momentOf(days, time);

    expect(() =>
      createTaskRequestSchema.parse({
        id: "00000000-0000-4000-8000-000000000001",
        title: "Ligar para a dentista",
        dueDate: moment.dueDate,
        dueTime: moment.dueTime,
        placement: moment.placement,
      }),
    ).not.toThrow();
  });
});
