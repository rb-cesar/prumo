import type { Task } from "@prumo/shared/schemas/task.schema";
import type { Cycle } from "./cycle.service.ts";

/** Quantas tarefas estão num ciclo e quantas delas foram concluídas. */
export type CycleTally = {
  plannedCount: number;
  doneCount: number;
  /** De 0 a 1. */
  doneRatio: number;
};

/** A conta das feitas num ciclo. */
export class CycleTallyService {
  of(tasks: readonly Task[], cycle: Cycle): CycleTally {
    const cycleTasks = tasks.filter((task) => task.cycleStart === cycle.start);
    const plannedCount = cycleTasks.length;
    const doneCount = cycleTasks.filter((task) => task.stage === "done").length;
    return {
      plannedCount,
      doneCount,
      doneRatio: plannedCount === 0 ? 0 : doneCount / plannedCount,
    };
  }
}
