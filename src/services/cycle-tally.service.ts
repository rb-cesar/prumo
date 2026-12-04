import type { Task } from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";
import type { Cycle } from "./cycle.service";
import { TaskListService } from "./task-list.service";

/** Quantas tarefas estão num ciclo e quantas delas foram concluídas. */
export type CycleTally = Readonly<{
  plannedCount: number;
  doneCount: number;
  /** De 0 a 1. */
  doneRatio: number;
}>;

/** A conta das feitas num ciclo. */
export class CycleTallyService extends ServiceBase {
  private readonly taskListService: TaskListService;

  constructor(taskListService = new TaskListService()) {
    super();
    this.taskListService = taskListService;
  }

  of(tasks: readonly Task[], cycle: Cycle): CycleTally {
    const cycleTasks = this.taskListService.inCycle(tasks, cycle);
    const plannedCount = cycleTasks.length;
    const doneCount = this.taskListService.inStage(cycleTasks, "done").length;
    return {
      plannedCount,
      doneCount,
      doneRatio: plannedCount === 0 ? 0 : doneCount / plannedCount,
    };
  }
}
