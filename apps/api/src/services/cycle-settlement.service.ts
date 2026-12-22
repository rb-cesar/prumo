import type { Clock } from "../infra/clock.ts";
import type { CycleClosingRepository } from "../repositories/cycle-closing.repository.ts";
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { CycleService } from "./cycle.service.ts";
import type { TaskService } from "./task.service.ts";

/** BR-T08 e BR-H08: o acerto dos ciclos que já acabaram, visto do ciclo atual. */
export class CycleSettlementService {
  private readonly taskRepository: TaskRepository;
  private readonly cycleClosingRepository: CycleClosingRepository;
  private readonly taskService: TaskService;
  private readonly cycleService: CycleService;
  private readonly clock: Clock;

  constructor(
    taskRepository: TaskRepository,
    cycleClosingRepository: CycleClosingRepository,
    taskService: TaskService,
    cycleService: CycleService,
    clock: Clock,
  ) {
    this.taskRepository = taskRepository;
    this.cycleClosingRepository = cycleClosingRepository;
    this.taskService = taskService;
    this.cycleService = cycleService;
    this.clock = clock;
  }

  /**
   * Anota quantas tarefas cada ciclo que acabou tinha e devolve ao backlog o que não foi concluído.
   * Pode ser pedido quantas vezes for: o fechamento é anotado antes, e um anotado não muda.
   */
  async settle(): Promise<void> {
    const currentCycle = this.cycleService.containing(this.clock.today());
    const tasks = await this.taskRepository.list();
    const ended = tasks.filter(
      (task) => task.cycleStart !== null && task.cycleStart < currentCycle.start,
    );
    const endedStarts = new Set(ended.map((task) => task.cycleStart as string));
    await this.cycleClosingRepository.record(
      [...endedStarts].map((cycleStart) => ({
        cycleStart,
        plannedCount: ended.filter((task) => task.cycleStart === cycleStart).length,
      })),
    );
    for (const task of ended) {
      if (task.stage !== "done") {
        await this.taskRepository.save(this.taskService.returnedToBacklog(task));
      }
    }
  }
}
