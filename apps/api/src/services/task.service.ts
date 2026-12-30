import type { EventStore } from "@prumo/event-log";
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
import {
  taskCreationEvents,
  taskEditEvents,
  taskRemovalEvent,
  taskStatusEvent,
} from "../helpers/task-events.ts";
import type { Clock } from "../infra/clock.ts";
import type { TaskEventMapper } from "../mappers/task-event.mapper.ts";
import type { EnvelopeRepository } from "../repositories/envelope.repository.ts";
import type { MilestoneRepository } from "../repositories/milestone.repository.ts";
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { TaskAgenda } from "./task-agenda.service.ts";
import type { TaskListService } from "./task-list.service.ts";

/** As tarefas e o que se faz com elas. A tela, o chat e os fluxos chegam todos aqui. */
export class TaskService {
  private readonly taskRepository: TaskRepository;
  private readonly milestoneRepository: MilestoneRepository;
  private readonly envelopeRepository: EnvelopeRepository;
  private readonly taskListService: TaskListService;
  private readonly clock: Clock;
  private readonly eventStore: EventStore;
  private readonly taskEventMapper: TaskEventMapper;
  private readonly agenda: TaskAgenda;

  constructor(
    taskRepository: TaskRepository,
    milestoneRepository: MilestoneRepository,
    envelopeRepository: EnvelopeRepository,
    taskListService: TaskListService,
    clock: Clock,
    eventStore: EventStore,
    taskEventMapper: TaskEventMapper,
    agenda: TaskAgenda,
  ) {
    this.agenda = agenda;
    this.taskRepository = taskRepository;
    this.milestoneRepository = milestoneRepository;
    this.envelopeRepository = envelopeRepository;
    this.taskListService = taskListService;
    this.clock = clock;
    this.eventStore = eventStore;
    this.taskEventMapper = taskEventMapper;
  }

  async list(): Promise<TaskListResponse> {
    const today = this.clock.today();
    const tasks = this.taskListService.of(await this.taskRepository.list(), today);
    const inCalendar = await this.agenda.taskIds();
    return {
      today,
      tasks: tasks.map((task) => ({ ...task, inCalendar: inCalendar.has(task.id) })),
    };
  }

  async events(taskId: string): Promise<TaskEventListResponse> {
    return { events: this.taskEventMapper.toHistory(await this.eventStore.listBySubject(taskId)) };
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
    if (requests.some((request) => request.inCalendar)) await this.agenda.requireReady();
    await this.taskRepository.add(
      tasks.map((task) => ({ task, events: taskCreationEvents(task, origin) })),
    );
    for (const [index, task] of tasks.entries()) {
      if (requests[index]?.inCalendar) await this.agenda.sync(task, true);
    }
  }

  /** Tirar o prazo tira também o horário. Sem mudança, nada é gravado. */
  async edit(
    taskId: string,
    request: EditTaskRequest,
    origin: TaskOrigin = "person",
  ): Promise<void> {
    const task = await this.require(taskId);
    const { inCalendar, ...changes } = request;
    const edited = { ...task, ...changes };
    const changed = this.valid(
      request.dueDate === null && request.dueTime === undefined
        ? { ...edited, dueTime: null }
        : edited,
    );
    const hasChanged = JSON.stringify(changed) !== JSON.stringify(task);
    if (!hasChanged && inCalendar === undefined) return;
    if (inCalendar) await this.agenda.requireReady();
    if (hasChanged) {
      await this.requireLinksOf([changed]);
      await this.taskRepository.save(changed, taskEditEvents(task, changed, origin));
    }
    // O que veio da própria agenda não volta para ela: seria um eco sem fim.
    if (origin !== "calendar") await this.agenda.sync(changed, inCalendar);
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
    const changed = { ...task, status, closedDate };
    await this.taskRepository.save(changed, [taskStatusEvent(changed, origin)]);
  }

  /** Excluir o que já não existe não muda nada. */
  async remove(taskId: string, origin: TaskOrigin = "person"): Promise<void> {
    const task = await this.taskRepository.findById(taskId);
    if (task === null) return;
    await this.taskRepository.remove(taskId, [taskRemovalEvent(task, origin)]);
    await this.agenda.remove(taskId);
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
