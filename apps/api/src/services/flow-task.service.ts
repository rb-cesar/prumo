import type { DomainEvent } from "@prumo/event-log";
import type { MoneyDirection, Task, TaskPriority } from "@prumo/shared/schemas/task.schema";
import type {
  ChangeAmountOutcome,
  FlowData,
  FlowSignal,
  NewFlowTask,
  TaskActions,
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

const DIRECTION_NAMES: Record<MoneyDirection, string> = { expense: "despesa", income: "receita" };
const PRIORITY_NAMES: Record<TaskPriority, string> = {
  high: "alta",
  medium: "média",
  low: "baixa",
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

  /** Se o milestone escolhido foi excluído, a tarefa nasce solta. */
  async create(task: NewFlowTask): Promise<void> {
    const { id, title, milestoneId, money, isBornClosed, dueDate, eventId } = task;
    const taskId = stableId(id);
    await this.taskService.create(
      {
        id: taskId,
        title,
        priority: "medium",
        dueDate,
        dueTime: null,
        milestoneId: (await this.milestoneOf(milestoneId))?.id ?? null,
        money: money === null ? null : { ...money, envelopeId: null },
        closedDate: isBornClosed ? this.clock.today() : null,
      },
      "flow",
    );
    const linkedEventId = eventId === null ? null : (parseEventReference(eventId)?.eventId ?? null);
    if (linkedEventId === null) return;
    // A tarefa que veio de um evento fica ligada a ele: remarcar um alcança o outro.
    const link = await this.calendarLinkRepository.findByEvent(linkedEventId);
    await this.calendarLinkRepository.save({
      eventId: linkedEventId,
      taskId,
      writtenVersion: link?.writtenVersion ?? null,
    });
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

  /** Os nomes que a pessoa vê no script. O valor vai em reais. */
  private async dataOf(task: Task): Promise<FlowData> {
    const milestone = await this.milestoneOf(task.milestoneId);
    return {
      titulo: task.title,
      valor: task.money === null ? null : task.money.amountInCents / 100,
      tipo: task.money === null ? null : DIRECTION_NAMES[task.money.direction],
      prazo: task.dueDate,
      hora: task.dueTime,
      prioridade: PRIORITY_NAMES[task.priority],
      milestone: milestone?.title ?? null,
      situacao: task.status === "closed" ? "concluída" : "aberta",
    };
  }
}
