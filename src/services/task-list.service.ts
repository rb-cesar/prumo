import type { Task, TaskPriority, TaskStage } from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";
import type { Cycle } from "./cycle.service";

export type TaskFilter = "all" | "money" | "high";

const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

/**
 * Os recortes e a ordem de uma lista de tarefas. Cada um recebe a lista e devolve outra; a original
 * fica como estava.
 */
export class TaskListService extends ServiceBase {
  inCycle(tasks: readonly Task[], cycle: Cycle): Task[] {
    return tasks.filter((task) => task.cycleStart === cycle.start);
  }

  inBacklog(tasks: readonly Task[]): Task[] {
    return tasks.filter((task) => task.cycleStart === null);
  }

  inStage(tasks: readonly Task[], stage: TaskStage): Task[] {
    return tasks.filter((task) => task.stage === stage);
  }

  matching(tasks: readonly Task[], filter: TaskFilter): Task[] {
    if (filter === "money") return tasks.filter((task) => task.money !== null);
    if (filter === "high") return tasks.filter((task) => task.priority === "high");
    return [...tasks];
  }

  /** BR-T05: por prazo (sem prazo por último) e, no empate, por prioridade. */
  inListOrder(tasks: readonly Task[]): Task[] {
    return [...tasks].sort((first, second) => {
      const firstDue = first.dueDate ?? "9999-12-31";
      const secondDue = second.dueDate ?? "9999-12-31";
      if (firstDue !== secondDue) return firstDue < secondDue ? -1 : 1;
      return PRIORITY_RANK[first.priority] - PRIORITY_RANK[second.priority];
    });
  }
}
