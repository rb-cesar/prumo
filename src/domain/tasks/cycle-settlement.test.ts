import { describe, expect, it } from "vitest";
import { Cycle } from "./cycle";
import { CycleSettlement } from "./cycle-settlement";
import { Task } from "./task";

const currentCycle = Cycle.containing("2026-11-25");
const lastWeek = Cycle.containing("2026-11-18");

function inCycle(id: string, cycle: Cycle) {
  return Task.create({ id, title: id, cycle });
}

describe("CycleSettlement", () => {
  const open = inCycle("open", lastWeek);
  const done = inCycle("done", lastWeek).moveToStage("done", "2026-11-19");
  const now = inCycle("now", currentCycle);
  const settlement = CycleSettlement.of([open, done, now], currentCycle);

  it("conta quantas tarefas o ciclo que acabou tinha", () => {
    expect(settlement.endedCycles).toEqual([{ cycleStart: lastWeek.start, plannedCount: 2 }]);
  });

  it("só muda o que ficou sem concluir, que volta ao backlog", () => {
    expect(settlement.changedTasks.map((task) => task.id)).toEqual(["open"]);
    expect(settlement.changedTasks[0]?.isInBacklog).toBe(true);
  });

  it("devolve todas as tarefas, na mesma ordem", () => {
    expect(settlement.tasks.map((task) => task.id)).toEqual(["open", "done", "now"]);
  });

  it("não há o que acertar quando nenhum ciclo acabou", () => {
    const untouched = CycleSettlement.of([now], currentCycle);

    expect(untouched.endedCycles).toEqual([]);
    expect(untouched.changedTasks).toEqual([]);
  });
});
