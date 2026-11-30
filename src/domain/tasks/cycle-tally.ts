import type { Cycle } from "./cycle";
import type { Task } from "./task";

/** Quantas pendências estão num ciclo e quantas delas foram concluídas. Imutável. */
export class CycleTally {
  readonly plannedCount: number;
  readonly doneCount: number;

  constructor(tasks: readonly Task[], cycle: Cycle) {
    const cycleTasks = tasks.filter((task) => task.cycle?.equals(cycle) === true);
    this.plannedCount = cycleTasks.length;
    this.doneCount = cycleTasks.filter((task) => task.stage === "done").length;
  }

  /** De 0 a 1. */
  get doneRatio(): number {
    return this.plannedCount === 0 ? 0 : this.doneCount / this.plannedCount;
  }
}
