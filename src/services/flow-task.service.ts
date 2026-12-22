import type { FlowData, FlowSignal, NewFlowTask, TaskActions } from "trama-engine";
import { NotFoundError } from "../helpers/application-error";
import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import type { Milestone } from "../schemas/milestone.schema";
import type { MoneyDirection, Task, TaskPriority } from "../schemas/task.schema";
import type { TaskEvent } from "../schemas/task-event.schema";
import { ServiceBase } from "./_service.base";
import { MilestoneService } from "./milestone.service";
import { TaskService } from "./task.service";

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
export class FlowTaskService extends ServiceBase implements TaskActions {
  private readonly taskService: TaskService;
  private readonly milestoneService: MilestoneService;
  private readonly clock: Clock;

  constructor(
    taskService: TaskService = new TaskService(),
    milestoneService: MilestoneService = new MilestoneService(),
    clock: Clock = new SystemClock(),
  ) {
    super();
    this.taskService = taskService;
    this.milestoneService = milestoneService;
    this.clock = clock;
  }

  /**
   * O sinal de um acontecimento; `null` quando ele não interessa a nenhum fluxo. O que um fluxo fez
   * também não conta: um fluxo não dispara outro, nem a si mesmo.
   */
  async signalOf({ kind, origin, taskId, sequence }: TaskEvent): Promise<FlowSignal | null> {
    if (origin === "flow" || (kind !== "created" && kind !== "closed")) return null;
    const task = (await this.taskService.list()).find((candidate) => candidate.id === taskId);
    if (task === undefined) return null;
    const { id, milestoneId } = task;
    return {
      kind: "task",
      change: kind,
      key: String(sequence),
      task: { id, milestoneId, data: await this.dataOf(task) },
    };
  }

  /** Se o milestone escolhido foi excluído, a tarefa nasce solta. */
  async create({ id, title, milestoneId, money, isBornClosed }: NewFlowTask): Promise<void> {
    await this.taskService.createTask(
      {
        id,
        title,
        milestoneId: (await this.milestoneOf(milestoneId))?.id ?? null,
        money: money === null ? null : { ...money, envelopeId: null },
        closedDate: isBornClosed ? this.clock.today() : null,
      },
      "flow",
    );
  }

  async changeDueDate(taskId: string, dueDate: string): Promise<boolean> {
    try {
      await this.taskService.editTask(taskId, { dueDate }, "flow");
      return true;
    } catch (error) {
      if (error instanceof NotFoundError) return false;
      throw error;
    }
  }

  private async milestoneOf(milestoneId: string | null): Promise<Milestone | undefined> {
    const milestones = await this.milestoneService.list();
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
      prioridade: PRIORITY_NAMES[task.priority],
      milestone: milestone?.title ?? null,
    };
  }
}
