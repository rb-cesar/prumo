import {
  type CreateTaskRequest,
  type EditTaskRequest,
  type Task,
  type TaskListResponse,
  type TaskRefusal,
  type TaskStatus,
  taskSchema,
} from "@prumo/shared/schemas/task.schema";
import type { TaskEventListResponse, TaskOrigin } from "@prumo/shared/schemas/task-event.schema";
import { NotFoundError, ValidationError } from "../helpers/application-error.ts";
import type { Clock } from "../infra/clock.ts";
import type { EnvelopeRepository } from "../repositories/envelope.repository.ts";
import type { MilestoneRepository } from "../repositories/milestone.repository.ts";
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { TaskListService } from "./task-list.service.ts";

/** As tarefas e o que se faz com elas. A tela, o chat e os fluxos chegam todos aqui. */
export class TaskService {
  private readonly taskRepository: TaskRepository;
  private readonly milestoneRepository: MilestoneRepository;
  private readonly envelopeRepository: EnvelopeRepository;
  private readonly taskListService: TaskListService;
  private readonly clock: Clock;

  constructor(
    taskRepository: TaskRepository,
    milestoneRepository: MilestoneRepository,
    envelopeRepository: EnvelopeRepository,
    taskListService: TaskListService,
    clock: Clock,
  ) {
    this.taskRepository = taskRepository;
    this.milestoneRepository = milestoneRepository;
    this.envelopeRepository = envelopeRepository;
    this.taskListService = taskListService;
    this.clock = clock;
  }

  async list(): Promise<TaskListResponse> {
    const today = this.clock.today();
    return { today, tasks: this.taskListService.of(await this.taskRepository.list(), today) };
  }

  async events(taskId: string): Promise<TaskEventListResponse> {
    return { events: await this.taskRepository.listEvents(taskId) };
  }

  create(request: CreateTaskRequest, origin: TaskOrigin = "person"): Promise<void> {
    return this.createAll([request], origin);
  }

  /** Todas ou nenhuma. Repetir o pedido não cria outra. */
  async createAll(
    requests: readonly CreateTaskRequest[],
    origin: TaskOrigin = "person",
  ): Promise<void> {
    const tasks = requests.map((request) =>
      this.valid({ ...request, status: request.closedDate === null ? "open" : "closed" }),
    );
    await this.requireLinksOf(tasks);
    await this.taskRepository.add(tasks, origin);
  }

  /** Tirar o prazo tira também o horário. Sem mudança, nada é gravado. */
  async edit(
    taskId: string,
    request: EditTaskRequest,
    origin: TaskOrigin = "person",
  ): Promise<void> {
    const task = await this.require(taskId);
    const edited = { ...task, ...request };
    const changed = this.valid(
      request.dueDate === null && request.dueTime === undefined
        ? { ...edited, dueTime: null }
        : edited,
    );
    if (JSON.stringify(changed) === JSON.stringify(task)) return;
    await this.requireLinksOf([changed]);
    await this.taskRepository.save(changed, { kind: "edited", origin });
  }

  /** Com valor, fechar é pagar ou receber hoje, e reabrir desfaz. Repetir o pedido não muda nada. */
  async changeStatus(
    taskId: string,
    status: TaskStatus,
    origin: TaskOrigin = "person",
  ): Promise<void> {
    const task = await this.require(taskId);
    if (task.status === status) return;
    const closedDate = status === "closed" ? this.clock.today() : null;
    await this.taskRepository.save(
      { ...task, status, closedDate },
      { kind: status === "closed" ? "closed" : "reopened", origin },
    );
  }

  remove(taskId: string, origin: TaskOrigin = "person"): Promise<void> {
    return this.taskRepository.remove(taskId, origin);
  }

  private async require(taskId: string): Promise<Task> {
    const task = await this.taskRepository.findById(taskId);
    if (task === null) throw new NotFoundError<TaskRefusal>("task-not-found");
    return task;
  }

  private valid(candidate: unknown): Task {
    const { data: task, error } = taskSchema.safeParse(candidate);
    if (task === undefined) throw new ValidationError(error.issues[0]?.message ?? "invalid-task");
    if (task.closedDate !== null && task.closedDate > this.clock.today()) {
      throw new ValidationError<TaskRefusal>("closed-date-in-future");
    }
    return task;
  }

  /** O envelope e o milestone das tarefas têm de existir. */
  private async requireLinksOf(tasks: readonly Task[]): Promise<void> {
    const envelopeIds = tasks.flatMap((task) => task.money?.envelopeId ?? []);
    if (envelopeIds.length > 0) {
      const known = new Set((await this.envelopeRepository.list()).map(({ id }) => id));
      if (envelopeIds.some((id) => !known.has(id))) {
        throw new NotFoundError<TaskRefusal>("envelope-not-found");
      }
    }
    for (const milestoneId of new Set(tasks.flatMap((task) => task.milestoneId ?? []))) {
      if ((await this.milestoneRepository.findById(milestoneId)) === null) {
        throw new NotFoundError<TaskRefusal>("milestone-not-found");
      }
    }
  }
}
