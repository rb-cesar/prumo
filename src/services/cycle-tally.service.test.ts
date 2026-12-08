import { describe, expect, it } from "vitest";
import { newTaskSchema } from "../schemas/task.schema";
import { CycleService } from "./cycle.service";
import { CycleTallyService } from "./cycle-tally.service";

const cycleService = new CycleService();
const cycleTallyService = new CycleTallyService();
const cycle = cycleService.containing("2026-11-13");
const previousCycle = cycleService.containing("2026-11-06");
const done = { stage: "done", doneDate: "2026-11-12" } as const;

describe("CycleTallyService", () => {
  it("conta as tarefas do ciclo e, entre elas, as concluídas", () => {
    const tasks = [
      newTaskSchema.parse({ id: "a", title: "aberta", cycleStart: cycle.start }),
      newTaskSchema.parse({ id: "b", title: "feita", cycleStart: cycle.start, ...done }),
      newTaskSchema.parse({ id: "c", title: "de outro ciclo", cycleStart: previousCycle.start }),
      newTaskSchema.parse({ id: "d", title: "no backlog" }),
    ];

    expect(cycleTallyService.of(tasks, cycle)).toMatchObject({ plannedCount: 2, doneCount: 1 });
  });

  it("a razão de concluídas é de 0 a 1, e zero num ciclo vazio", () => {
    const finished = newTaskSchema.parse({
      id: "a",
      title: "feita",
      cycleStart: cycle.start,
      ...done,
    });

    expect(cycleTallyService.of([finished], cycle).doneRatio).toBe(1);
    expect(cycleTallyService.of([], cycle).doneRatio).toBe(0);
  });
});

describe("CycleTallyService.currentOf", () => {
  it("conta o ciclo de hoje, ignorando o backlog e outros ciclos, e os dias que faltam", () => {
    const tasks = [
      newTaskSchema.parse({ id: "a", title: "aberta", cycleStart: cycle.start }),
      newTaskSchema.parse({ id: "b", title: "feita", cycleStart: cycle.start, ...done }),
      newTaskSchema.parse({ id: "c", title: "de outro ciclo", cycleStart: previousCycle.start }),
      newTaskSchema.parse({ id: "d", title: "no backlog" }),
    ];

    expect(cycleTallyService.currentOf(tasks, "2026-11-13")).toEqual({
      label: "8 a 14 nov",
      daysLeft: 1,
      plannedCount: 2,
      doneCount: 1,
      doneRatio: 0.5,
    });
    expect(cycleTallyService.currentOf([], "2026-11-14").daysLeft).toBe(0);
  });
});
