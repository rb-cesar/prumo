import type { Task, TaskPriority, TaskScope, TaskStage } from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";
import { AgendaService, type DatedTask } from "./agenda.service";
import { type Cycle, CycleService } from "./cycle.service";

export type TaskFilter = "all" | "money" | "high";

/** O que a pessoa escolheu ver: o ciclo (numa etapa) ou o backlog, com um filtro. */
export type TaskChoice = { scope: TaskScope; stage: TaskStage; filter: TaskFilter };

/** A lista de tarefas pronta para a tela. */
export type TaskBoard = Readonly<{
  today: string;
  /** O ciclo de hoje: "8 a 14 nov". */
  cycleLabel: string;
  counts: { cycle: number; backlog: number; todo: number; doing: number; done: number };
  /** Só as escolhidas, já em ordem. */
  tasks: DatedTask[];
}>;

/** Uma tarefa aberta nos detalhes. */
export type TaskDetail = Readonly<{
  task: DatedTask;
  /** O ciclo em que ela está; `null` no backlog. */
  cycleLabel: string | null;
  /** O ciclo de hoje, para onde ela pode ser puxada. */
  currentCycleLabel: string;
}>;

const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

/**
 * Os recortes e a ordem de uma lista de tarefas. Cada um recebe a lista e devolve outra; a original
 * fica como estava.
 */
export class TaskListService extends ServiceBase {
  private readonly cycleService: CycleService;
  private readonly agendaService: AgendaService;

  constructor(cycleService = new CycleService(), agendaService = new AgendaService()) {
    super();
    this.cycleService = cycleService;
    this.agendaService = agendaService;
  }

  boardOf(tasks: readonly Task[], today: string, choice: TaskChoice): TaskBoard {
    const currentCycle = this.cycleService.containing(today);
    const inCycle = this.inCycle(tasks, currentCycle);
    const inBacklog = this.inBacklog(tasks);
    const chosen = choice.scope === "cycle" ? this.inStage(inCycle, choice.stage) : inBacklog;
    return {
      today,
      cycleLabel: currentCycle.label,
      counts: {
        cycle: inCycle.length,
        backlog: inBacklog.length,
        todo: this.inStage(inCycle, "todo").length,
        doing: this.inStage(inCycle, "doing").length,
        done: this.inStage(inCycle, "done").length,
      },
      tasks: this.inListOrder(this.matching(chosen, choice.filter)).map((task) =>
        this.agendaService.dated(task, today),
      ),
    };
  }

  /** `null` quando não há tarefa com esse id. */
  detailOf(tasks: readonly Task[], taskId: string, today: string): TaskDetail | null {
    const task = tasks.find((candidate) => candidate.id === taskId);
    if (task === undefined) return null;
    return {
      task: this.agendaService.dated(task, today),
      cycleLabel:
        task.cycleStart === null ? null : this.cycleService.startingOn(task.cycleStart).label,
      currentCycleLabel: this.cycleService.containing(today).label,
    };
  }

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

  /** BR-F10: as abertas que têm valor, por prazo; as sem prazo por último. */
  openWithMoney(tasks: readonly Task[]): Task[] {
    return tasks
      .filter((task) => task.stage !== "done" && task.money !== null)
      .sort((first, second) => (first.dueDate ?? "9").localeCompare(second.dueDate ?? "9"));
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
