import { describe, expect, it } from "vitest";
import { FixedClock } from "../infra/fixed-clock";
import { InMemoryCycleClosingRepository } from "../repositories/cycle-closing.repository";
import { InMemoryTaskRepository } from "../repositories/task.repository";
import { type NewTaskInput, newTaskSchema, type Task } from "../schemas/task.schema";
import { type Cycle, CycleService } from "./cycle.service";
import { CycleSettlementService } from "./cycle-settlement.service";
import { TaskService } from "./task.service";

const today = "2026-11-25";
const cycleService = new CycleService();
const currentCycle = cycleService.containing(today);
const lastWeek = cycleService.containing("2026-11-18");
const twoWeeksAgo = cycleService.containing("2026-11-11");

function inCycle(id: string, cycle: Cycle, extra: Partial<NewTaskInput> = {}): Task {
  return newTaskSchema.parse({ id, title: id, cycleStart: cycle.start, ...extra });
}

const doneOn = (day: string) => ({ stage: "done", doneDate: day }) as const;

function setUp(seed: Task[] = []) {
  const clock = new FixedClock(today);
  const tasks = new InMemoryTaskRepository(seed);
  const closings = new InMemoryCycleClosingRepository();
  const service = new CycleSettlementService(tasks, closings, new TaskService(tasks, clock), clock);
  return { service, tasks, closings };
}

describe("CycleSettlementService.of", () => {
  const { service } = setUp();
  const open = inCycle("open", lastWeek);
  const done = inCycle("done", lastWeek, doneOn("2026-11-19"));
  const now = inCycle("now", currentCycle);
  const settlement = service.of([open, done, now], currentCycle);

  it("conta quantas tarefas o ciclo que acabou tinha", () => {
    expect(settlement.endedCycles).toEqual([{ cycleStart: lastWeek.start, plannedCount: 2 }]);
  });

  it("só muda o que ficou sem concluir, que volta ao backlog", () => {
    expect(settlement.changedTasks.map((task) => task.id)).toEqual(["open"]);
    expect(settlement.changedTasks[0]?.cycleStart).toBeNull();
  });

  it("devolve todas as tarefas, na mesma ordem", () => {
    expect(settlement.tasks.map((task) => task.id)).toEqual(["open", "done", "now"]);
  });

  it("não há o que acertar quando nenhum ciclo acabou", () => {
    const untouched = service.of([now], currentCycle);

    expect(untouched.endedCycles).toEqual([]);
    expect(untouched.changedTasks).toEqual([]);
  });
});

describe("CycleSettlementService.settledFor", () => {
  const { service } = setUp();

  it("devolve ao backlog, na virada, o que não foi concluído no ciclo que acabou", () => {
    const doingLastWeek = inCycle("a", lastWeek, { stage: "doing" });

    const settled = service.settledFor(doingLastWeek, currentCycle);

    expect([settled.cycleStart, settled.stage]).toEqual([null, "todo"]);
  });

  it("deixa a concluída no ciclo em que foi feita", () => {
    const doneLastWeek = inCycle("a", lastWeek, doneOn("2026-11-19"));

    expect(service.settledFor(doneLastWeek, currentCycle).cycleStart).toBe(lastWeek.start);
  });

  it("não mexe no que está no ciclo atual nem no backlog", () => {
    const inCurrentCycle = inCycle("a", currentCycle);
    const inBacklog = newTaskSchema.parse({ id: "b", title: "b" });

    expect([
      service.settledFor(inCurrentCycle, currentCycle),
      service.settledFor(inBacklog, currentCycle),
    ]).toEqual([inCurrentCycle, inBacklog]);
  });

  it("devolve tudo de uma vez quando o app ficou fechado por duas semanas", () => {
    const forgotten = inCycle("a", twoWeeksAgo);

    expect(service.settledFor(forgotten, currentCycle).cycleStart).toBeNull();
  });
});

describe("CycleSettlementService.settleEndedCycles", () => {
  it("anota quantas tarefas o ciclo que acabou tinha, concluídas ou não", async () => {
    const { service } = setUp([
      inCycle("a", lastWeek),
      inCycle("b", lastWeek, doneOn("2026-11-19")),
      inCycle("c", lastWeek, { stage: "doing" }),
      inCycle("d", twoWeeksAgo, doneOn("2026-11-12")),
      inCycle("e", currentCycle),
    ]);

    await service.settleEndedCycles();

    expect(await service.listClosings()).toEqual([
      { cycleStart: lastWeek.start, plannedCount: 3 },
      { cycleStart: twoWeeksAgo.start, plannedCount: 1 },
    ]);
  });

  it("devolve ao backlog, gravando, o que sobrou e mantém o concluído no ciclo", async () => {
    const { service, tasks } = setUp([
      inCycle("open", lastWeek),
      inCycle("done", lastWeek, doneOn("2026-11-19")),
    ]);

    await service.settleEndedCycles();

    const stored = await tasks.list();
    expect(stored.find((task) => task.id === "open")?.cycleStart).toBeNull();
    expect(stored.find((task) => task.id === "done")?.cycleStart).toBe(lastWeek.start);
  });

  it("não sobrescreve o fechamento já anotado, mesmo rodando de novo", async () => {
    const { service, closings } = setUp([
      inCycle("open", lastWeek),
      inCycle("done", lastWeek, doneOn("2026-11-19")),
    ]);

    await service.settleEndedCycles();
    await service.settleEndedCycles();

    expect(await closings.list()).toEqual([{ cycleStart: lastWeek.start, plannedCount: 2 }]);
  });

  it("não anota o ciclo de hoje nem tarefas do backlog", async () => {
    const { service, closings } = setUp([
      inCycle("now", currentCycle),
      newTaskSchema.parse({ id: "x", title: "x" }),
    ]);

    await service.settleEndedCycles();

    expect(await closings.list()).toEqual([]);
  });
});
