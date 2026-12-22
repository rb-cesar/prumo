import { describe, expect, it } from "vitest";
import { InMemoryCycleClosingRepository } from "../repositories/cycle-closing.repository.ts";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository.ts";
import { InMemoryTaskRepository } from "../repositories/task.repository.ts";
import { FixedClock } from "../tests/fixed-clock.ts";
import { task } from "../tests/tasks.ts";
import { AgendaService } from "./agenda.service.ts";
import { CycleService } from "./cycle.service.ts";
import { CycleSettlementService } from "./cycle-settlement.service.ts";
import { CycleTallyService } from "./cycle-tally.service.ts";
import { TaskService } from "./task.service.ts";
import { TaskBoardService } from "./task-board.service.ts";

function setUp() {
  const tasks = new InMemoryTaskRepository();
  const closings = new InMemoryCycleClosingRepository();
  const clock = new FixedClock("2026-11-16");
  const cycles = new CycleService();
  const board = new TaskBoardService(cycles, new CycleTallyService(), new AgendaService());
  const taskService = new TaskService(
    tasks,
    new InMemoryEnvelopeRepository([]),
    board,
    cycles,
    clock,
  );
  const service = new CycleSettlementService(tasks, closings, taskService, cycles, clock);
  return { service, tasks, closings };
}

describe("CycleSettlementService.settle (BR-T08 e BR-H08)", () => {
  it("anota o ciclo que acabou e devolve ao backlog o que não foi concluído", async () => {
    const { service, tasks, closings } = setUp();
    const done = task({ stage: "done", cycleStart: "2026-11-08", doneDate: "2026-11-10" });
    const doing = task({ stage: "doing", cycleStart: "2026-11-08" });
    const current = task({ cycleStart: "2026-11-15" });
    for (const each of [done, doing, current]) await tasks.save(each);

    await service.settle();
    await service.settle();

    expect(await closings.list()).toEqual([{ cycleStart: "2026-11-08", plannedCount: 2 }]);
    expect(await tasks.list()).toEqual([
      done,
      { ...doing, stage: "todo", cycleStart: null },
      current,
    ]);
  });
});
