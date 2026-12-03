import type { Cycle } from "./cycle";
import type { Task } from "./task";

/** Um ciclo que acabou e quantas tarefas ele tinha, concluídas ou não. */
export type EndedCycle = { cycleStart: string; plannedCount: number };

/**
 * BR-T08 e BR-H08: o acerto dos ciclos que já acabaram, visto do ciclo atual. Diz quantas tarefas
 * cada um tinha e devolve ao backlog o que não foi concluído. Só calcula: quem grava é quem pede.
 * Idempotente, porque o que já voltou ao backlog não pertence mais a ciclo nenhum.
 */
export class CycleSettlement {
  private readonly before: readonly Task[];
  private readonly after: Task[];
  private readonly currentCycle: Cycle;

  private constructor(tasks: readonly Task[], currentCycle: Cycle) {
    this.before = tasks;
    this.after = tasks.map((task) => task.settledFor(currentCycle));
    this.currentCycle = currentCycle;
  }

  static of(tasks: readonly Task[], currentCycle: Cycle): CycleSettlement {
    return new CycleSettlement(tasks, currentCycle);
  }

  /** Todas as tarefas, já acertadas. */
  get tasks(): Task[] {
    return [...this.after];
  }

  /** Só as que mudaram com o acerto. */
  get changedTasks(): Task[] {
    return this.after.filter((task, index) => task !== this.before[index]);
  }

  get endedCycles(): EndedCycle[] {
    const starts = this.before
      .map((task) => task.cycle?.start ?? null)
      .filter((start): start is string => start !== null && start < this.currentCycle.start);
    return [...new Set(starts)].map((cycleStart) => ({
      cycleStart,
      plannedCount: this.before.filter((task) => task.cycle?.start === cycleStart).length,
    }));
  }
}
