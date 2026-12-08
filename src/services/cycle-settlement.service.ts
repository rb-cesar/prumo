import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import {
  type CycleClosingRepository,
  SqliteCycleClosingRepository,
} from "../repositories/cycle-closing.repository";
import { SqliteTaskRepository, type TaskRepository } from "../repositories/task.repository";
import type { CycleClosing } from "../schemas/cycle-closing.schema";
import type { Task } from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";
import { type Cycle, CycleService } from "./cycle.service";
import { TaskService } from "./task.service";

/** Um ciclo que acabou e quantas tarefas ele tinha, concluídas ou não. */
export type EndedCycle = { cycleStart: string; plannedCount: number };

/** O acerto calculado: o que há para anotar e o que mudou. */
export type CycleSettlement = Readonly<{
  /** Todas as tarefas, já acertadas. */
  tasks: Task[];
  /** Só as que mudaram com o acerto. */
  changedTasks: Task[];
  endedCycles: EndedCycle[];
}>;

/** BR-T08 e BR-H08: o acerto dos ciclos que já acabaram, visto do ciclo atual. */
export class CycleSettlementService extends ServiceBase {
  private readonly taskRepository: TaskRepository;
  private readonly cycleClosingRepository: CycleClosingRepository;
  private readonly taskService: TaskService;
  private readonly clock: Clock;
  private readonly cycleService: CycleService;

  constructor(
    taskRepository: TaskRepository = new SqliteTaskRepository(),
    cycleClosingRepository: CycleClosingRepository = new SqliteCycleClosingRepository(),
    taskService: TaskService = new TaskService(),
    clock: Clock = new SystemClock(),
    cycleService = new CycleService(),
  ) {
    super();
    this.taskRepository = taskRepository;
    this.cycleClosingRepository = cycleClosingRepository;
    this.taskService = taskService;
    this.clock = clock;
    this.cycleService = cycleService;
  }

  /**
   * Lê as tarefas com os ciclos que acabaram já acertados, gravando o acerto. Pode rodar em qualquer
   * tela, quantas vezes for, que o resultado é o mesmo.
   */
  async settleEndedCycles(): Promise<Task[]> {
    const currentCycle = this.cycleService.containing(this.clock.today());
    const settlement = this.of(await this.taskRepository.list(), currentCycle);
    const { endedCycles } = settlement;
    if (endedCycles.length > 0) await this.cycleClosingRepository.record(endedCycles);
    await Promise.all(settlement.changedTasks.map((task) => this.taskRepository.save(task)));
    return settlement.tasks;
  }

  listClosings(): Promise<CycleClosing[]> {
    return this.cycleClosingRepository.list();
  }

  /**
   * Diz quantas tarefas cada ciclo que acabou tinha e devolve ao backlog o que não foi concluído.
   * Só calcula. Idempotente, porque o que já voltou ao backlog não pertence mais a ciclo nenhum.
   */
  of(tasks: readonly Task[], currentCycle: Cycle): CycleSettlement {
    const settled = tasks.map((task) => this.settledFor(task, currentCycle));
    const endedStarts = tasks
      .map((task) => task.cycleStart)
      .filter((start): start is string => start !== null && start < currentCycle.start);
    return {
      tasks: settled,
      changedTasks: settled.filter((task, index) => task !== tasks[index]),
      endedCycles: [...new Set(endedStarts)].map((cycleStart) => ({
        cycleStart,
        plannedCount: tasks.filter((task) => task.cycleStart === cycleStart).length,
      })),
    };
  }

  /** BR-T08: o que não foi concluído num ciclo que já terminou volta ao backlog. */
  settledFor(task: Task, currentCycle: Cycle): Task {
    const cycleHasEnded = task.cycleStart !== null && task.cycleStart < currentCycle.start;
    return cycleHasEnded && task.stage !== "done" ? this.taskService.returnedToBacklog(task) : task;
  }
}
