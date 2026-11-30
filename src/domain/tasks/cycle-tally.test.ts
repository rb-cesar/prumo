import { describe, expect, it } from "vitest";
import { Cycle } from "./cycle";
import { CycleTally } from "./cycle-tally";
import { Task } from "./task";

const cycle = Cycle.containing("2026-11-13");
const previousCycle = Cycle.containing("2026-11-06");

describe("CycleTally", () => {
  it("conta as pendências do ciclo e, entre elas, as concluídas", () => {
    const tasks = [
      Task.create({ id: "a", title: "aberta", cycle }),
      Task.create({ id: "b", title: "feita", cycle }).moveToStage("done", "2026-11-12"),
      Task.create({ id: "c", title: "de outro ciclo", cycle: previousCycle }),
      Task.create({ id: "d", title: "no backlog" }),
    ];

    expect(new CycleTally(tasks, cycle)).toMatchObject({ plannedCount: 2, doneCount: 1 });
  });

  it("a razão de concluídas é de 0 a 1, e zero num ciclo vazio", () => {
    const done = Task.create({ id: "a", title: "feita", cycle }).moveToStage("done", "2026-11-12");

    expect(new CycleTally([done], cycle).doneRatio).toBe(1);
    expect(new CycleTally([], cycle).doneRatio).toBe(0);
  });
});
