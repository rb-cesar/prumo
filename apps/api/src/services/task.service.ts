import {
  type CreateTaskRequest,
  type Task,
  type TaskBoardResponse,
  type TaskPlacement,
  type TaskRefusal,
  taskSchema,
} from "@prumo/shared/schemas/task.schema";
import { NotFoundError, ValidationError } from "../helpers/application-error.ts";
import type { Clock } from "../infra/clock.ts";
import type { EnvelopeRepository } from "../repositories/envelope.repository.ts";
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { CycleService } from "./cycle.service.ts";
import type { TaskBoardService } from "./task-board.service.ts";

/** As tarefas guardadas e o que se faz com elas: criar, puxar, mover e apagar. */
export class TaskService {
  private readonly taskRepository: TaskRepository;
  private readonly envelopeRepository: EnvelopeRepository;
  private readonly taskBoardService: TaskBoardService;
  private readonly cycleService: CycleService;
  private readonly clock: Clock;

  constructor(
    taskRepository: TaskRepository,
    envelopeRepository: EnvelopeRepository,
    taskBoardService: TaskBoardService,
    cycleService: CycleService,
    clock: Clock,
  ) {
    this.taskRepository = taskRepository;
    this.envelopeRepository = envelopeRepository;
    this.taskBoardService = taskBoardService;
    this.cycleService = cycleService;
    this.clock = clock;
  }

  async list(): Promise<TaskBoardResponse> {
    return this.taskBoardService.boardOf(await this.taskRepository.list(), this.clock.today());
  }

  /** BR-T01: nasce em A fazer. A que "já foi feita" nasce concluída, hoje, no ciclo atual. */
  async create({ placement, done, ...request }: CreateTaskRequest): Promise<void> {
    const envelopeId = request.money?.envelopeId ?? null;
    if (envelopeId !== null) await this.requireEnvelope(envelopeId);
    const today = this.clock.today();
    const isInCycle = done || placement === "cycle";
    await this.taskRepository.save(
      taskSchema.parse({
        ...request,
        cycleStart: isInCycle ? this.cycleService.containing(today).start : null,
        stage: done ? "done" : "todo",
        doneDate: done ? today : null,
      }),
    );
  }

  /** BR-T07: "Puxar" leva ao ciclo de hoje; "Mover para o backlog" tira do ciclo. */
  async place(taskId: string, placement: TaskPlacement): Promise<void> {
    const task = await this.require(taskId);
    await this.taskRepository.save(
      placement === "cycle"
        ? { ...task, cycleStart: this.cycleService.containing(this.clock.today()).start }
        : this.returnedToBacklog(task),
    );
  }

  remove(taskId: string): Promise<void> {
    return this.taskRepository.remove(taskId);
  }

  /** A tarefa como fica no backlog. Fazendo só existe dentro de um ciclo, então volta para A fazer. */
  private returnedToBacklog(task: Task): Task {
    if (task.stage === "done") {
      throw new ValidationError<TaskRefusal>("done-task-stays-in-cycle");
    }
    const stage = task.stage === "doing" ? "todo" : task.stage;
    return { ...task, stage, cycleStart: null };
  }

  private async require(taskId: string): Promise<Task> {
    const task = await this.taskRepository.findById(taskId);
    if (task === null) throw new NotFoundError<TaskRefusal>("task-not-found");
    return task;
  }

  private async requireEnvelope(envelopeId: string): Promise<void> {
    const envelopes = await this.envelopeRepository.list();
    if (!envelopes.some((envelope) => envelope.id === envelopeId)) {
      throw new NotFoundError<TaskRefusal>("envelope-not-found");
    }
  }
}
