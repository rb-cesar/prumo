import type { DomainEvent } from "@prumo/event-log";
import { taskFlowData } from "@prumo/shared/helpers/task-flow-data";
import type { Task } from "@prumo/shared/schemas/task.schema";
import type {
  ChangeAmountOutcome,
  FlowData,
  FlowSignal,
  ListedFlowTask,
  NewFlowTask,
  TaskActions,
  TaskFilter,
} from "trama-engine";
import { NotFoundError } from "../helpers/application-error.ts";
import { parseEventReference } from "../helpers/calendar-reference.ts";
import { stableId } from "../helpers/stable-id.ts";
import type { Clock } from "../infra/clock.ts";
import type { CalendarLinkRepository } from "../repositories/calendar-link.repository.ts";
import type { MilestoneRepository } from "../repositories/milestone.repository.ts";
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { TaskService } from "./task.service.ts";

type TaskChange = Extract<FlowSignal, { kind: "task" }>["change"];

/** Os eventos do log que um fluxo sabe escutar. */
const CHANGES_BY_TYPE: Partial<Record<string, TaskChange>> = {
  "task.created": "created",
  "task.closed": "closed",
  "task.reopened": "reopened",
  "task.due-date-changed": "due-changed",
  "task.amount-changed": "amount-changed",
};

/**
 * A ponte entre as tarefas do Prumo e a Trama Engine, nos dois sentidos: conta ao motor o que aconteceu
 * com uma tarefa e faz com as tarefas o que um fluxo pede.
 */
export class FlowTaskService implements TaskActions {
  private readonly taskService: TaskService;
  private readonly taskRepository: TaskRepository;
  private readonly milestoneRepository: MilestoneRepository;
  private readonly calendarLinkRepository: CalendarLinkRepository;
  private readonly clock: Clock;

  constructor(
    taskService: TaskService,
    taskRepository: TaskRepository,
    milestoneRepository: MilestoneRepository,
    calendarLinkRepository: CalendarLinkRepository,
    clock: Clock,
  ) {
    this.taskService = taskService;
    this.taskRepository = taskRepository;
    this.milestoneRepository = milestoneRepository;
    this.calendarLinkRepository = calendarLinkRepository;
    this.clock = clock;
  }

  /**
   * O sinal de um acontecimento; `null` quando ele não interessa a nenhum fluxo. O que um fluxo fez
   * também não conta: um fluxo não dispara outro, nem a si mesmo.
   */
  async signalOf({ id: key, type, actor, subject }: DomainEvent): Promise<FlowSignal | null> {
    const change = CHANGES_BY_TYPE[type];
    if (actor === "flow" || change === undefined) return null;
    const task = await this.taskRepository.findById(subject.id);
    if (task === null) return null;
    const { id, milestoneId } = task;
    return {
      kind: "task",
      change,
      key,
      task: { id, milestoneId, data: await this.dataOf(task) },
    };
  }

  /** Um sinal para cada tarefa aberta com prazo: é por ele que o motor sabe que um prazo está chegando. */
  async dueSignals(): Promise<FlowSignal[]> {
    const { timeZone } = this.clock;
    const now = this.clock.now();
    const signals: FlowSignal[] = [];
    for (const task of await this.taskRepository.list()) {
      if (task.status !== "open" || task.dueDate === null) continue;
      const { id, milestoneId, dueDate } = task;
      const data = await this.dataOf(task);
      signals.push({
        kind: "task-due",
        now,
        timeZone,
        dueDate,
        task: { id, milestoneId, data },
      });
    }
    return signals;
  }

  async create(task: NewFlowTask): Promise<void> {
    await this.taskService.create(await this.requestOf(task), "flow");
    const eventId =
      task.eventId === null ? null : (parseEventReference(task.eventId)?.eventId ?? null);
    if (eventId === null) return;
    // A tarefa que veio de um evento fica ligada a ele: remarcar um alcança o outro.
    const link = await this.calendarLinkRepository.findByEvent(eventId);
    await this.calendarLinkRepository.save({
      eventId,
      taskId: stableId(task.id),
      writtenVersion: link?.writtenVersion ?? null,
    });
  }

  /** As de uma lista, que não vêm de um evento: todas ou nenhuma. */
  async createMany(tasks: NewFlowTask[]): Promise<void> {
    const requests = await Promise.all(tasks.map((task) => this.requestOf(task)));
    await this.taskService.createAll(requests, "flow");
  }

  /** Se o milestone escolhido foi excluído, a tarefa nasce solta. */
  private async requestOf({ id, title, milestoneId, money, dueDate }: NewFlowTask) {
    return {
      id: stableId(id),
      title,
      priority: "medium" as const,
      dueDate,
      dueTime: null,
      milestoneId: (await this.milestoneOf(milestoneId))?.id ?? null,
      money: money === null ? null : { ...money, envelopeId: null },
      closedDate: null,
    };
  }

  changeDueDate(taskId: string, dueDate: string): Promise<boolean> {
    return this.unlessMissing(() => this.taskService.edit(taskId, { dueDate }, "flow"));
  }

  complete(taskId: string): Promise<boolean> {
    return this.unlessMissing(() => this.taskService.changeStatus(taskId, "closed", "flow"));
  }

  async changeAmount(taskId: string, amountInCents: number): Promise<ChangeAmountOutcome> {
    const task = await this.taskRepository.findById(taskId);
    if (task === null) return "task-not-found";
    if (task.money === null) return "no-money";
    const money = { ...task.money, amountInCents };
    const wasChanged = await this.unlessMissing(() =>
      this.taskService.edit(taskId, { money }, "flow"),
    );
    return wasChanged ? "done" : "task-not-found";
  }

  async list({ situation, money, milestoneId }: TaskFilter): Promise<ListedFlowTask[]> {
    const tasks = await this.taskRepository.list();
    const milestones = await this.milestoneRepository.list();
    const titles = new Map(milestones.map(({ id, title }) => [id, title]));
    return tasks
      .filter((task) => situation === "all" || task.status === situation)
      .filter((task) => money === "any" || task.money?.direction === money)
      .filter((task) => milestoneId === null || task.milestoneId === milestoneId)
      .toSorted((first, second) => (first.dueDate ?? "9").localeCompare(second.dueDate ?? "9"))
      .map((task) => {
        const title = task.milestoneId === null ? null : (titles.get(task.milestoneId) ?? null);
        const { titulo, prazo, valor, tipo, situacao } = taskFlowData(task, title);
        return { id: task.id, titulo, prazo, valor, tipo, situacao, milestone: title };
      }) as ListedFlowTask[];
  }

  rename(taskId: string, title: string): Promise<boolean> {
    return this.unlessMissing(() => this.taskService.edit(taskId, { title }, "flow"));
  }

  reopen(taskId: string): Promise<boolean> {
    return this.unlessMissing(() => this.taskService.changeStatus(taskId, "open", "flow"));
  }

  remove(taskId: string): Promise<void> {
    return this.taskService.remove(taskId, "flow");
  }

  /** `false` se a tarefa sumiu no meio do caminho. */
  private async unlessMissing(change: () => Promise<void>): Promise<boolean> {
    try {
      await change();
      return true;
    } catch (error) {
      if (error instanceof NotFoundError) return false;
      throw error;
    }
  }

  private async milestoneOf(milestoneId: string | null) {
    if (milestoneId === null) return undefined;
    const milestones = await this.milestoneRepository.list();
    return milestones.find((candidate) => candidate.id === milestoneId);
  }

  private async dataOf(task: Task): Promise<FlowData> {
    const milestone = await this.milestoneOf(task.milestoneId);
    return taskFlowData(task, milestone?.title ?? null);
  }
}
