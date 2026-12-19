import { daysBetween } from "@prumo/shared/helpers/iso-date";
import type { Task } from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";
import { type Cycle, CycleService } from "./cycle.service";
import { TaskListService } from "./task-list.service";

/** Quantas tarefas estão num ciclo e quantas delas foram concluídas. */
export type CycleTally = Readonly<{
  plannedCount: number;
  doneCount: number;
  /** De 0 a 1. */
  doneRatio: number;
}>;

/** O andamento do ciclo de hoje. */
export type CycleProgress = CycleTally &
  Readonly<{
    /** "8 a 14 nov" */
    label: string;
    /** Zero no último dia. */
    daysLeft: number;
  }>;

/** A conta das feitas num ciclo. */
export class CycleTallyService extends ServiceBase {
  private readonly taskListService: TaskListService;

  private readonly cycleService: CycleService;

  constructor(taskListService = new TaskListService(), cycleService = new CycleService()) {
    super();
    this.taskListService = taskListService;
    this.cycleService = cycleService;
  }

  currentOf(tasks: readonly Task[], today: string): CycleProgress {
    const cycle = this.cycleService.containing(today);
    return {
      ...this.of(tasks, cycle),
      label: cycle.label,
      daysLeft: daysBetween(today, cycle.end),
    };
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
