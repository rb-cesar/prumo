import type { Milestone } from "../schemas/milestone.schema";
import type { MoneyDirection, Task } from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";
import { type DatedTask, TaskListService } from "./task-list.service";

/** O dinheiro de um milestone num sentido: o previsto é o que já foi mais o que falta. */
export type MilestoneMoney = Readonly<{
  plannedInCents: number;
  /** Pago ou recebido: o valor das tarefas fechadas. */
  settledInCents: number;
  /** A pagar ou a receber: o valor das abertas. */
  openInCents: number;
}>;

export type MilestoneSummary = Readonly<{
  milestone: Milestone;
  taskCount: number;
  closedCount: number;
  /** De 0 a 1; sem tarefas, zero. */
  progress: number;
  /** `null` quando nenhuma tarefa dele tem despesa. */
  expense: MilestoneMoney | null;
  /** `null` quando nenhuma tarefa dele tem receita. */
  income: MilestoneMoney | null;
}>;

export type MilestoneBoard = Readonly<{
  /** Por prazo; os sem prazo por último. */
  open: MilestoneSummary[];
  /** Do fechado mais recente para o mais antigo. */
  closed: MilestoneSummary[];
  /** Tarefas abertas sem milestone. */
  looseOpenCount: number;
}>;

export type MilestoneDetail = Readonly<{
  summary: MilestoneSummary;
  openTasks: DatedTask[];
  closedTasks: DatedTask[];
}>;

/** O andamento e o dinheiro de cada milestone, somados das tarefas dele. */
export class MilestoneBoardService extends ServiceBase {
  private readonly taskListService: TaskListService;

  constructor(taskListService = new TaskListService()) {
    super();
    this.taskListService = taskListService;
  }

  boardOf(milestones: readonly Milestone[], tasks: readonly Task[]): MilestoneBoard {
    const summaries = milestones.map((milestone) => this.summaryOf(milestone, tasks));
    return {
      open: summaries
        .filter(({ milestone }) => milestone.closedDate === null)
        .sort((first, second) =>
          (first.milestone.dueDate ?? "9").localeCompare(second.milestone.dueDate ?? "9"),
        ),
      closed: summaries
        .filter(({ milestone }) => milestone.closedDate !== null)
        .sort((first, second) =>
          (second.milestone.closedDate ?? "").localeCompare(first.milestone.closedDate ?? ""),
        ),
      looseOpenCount: tasks.filter((task) => task.milestoneId === null && task.status === "open")
        .length,
    };
  }

  /** `null` quando não há milestone com esse id. */
  detailOf(
    milestones: readonly Milestone[],
    tasks: readonly Task[],
    milestoneId: string,
    today: string,
  ): MilestoneDetail | null {
    const milestone = milestones.find((candidate) => candidate.id === milestoneId);
    if (milestone === undefined) return null;
    const own = tasks.filter((task) => task.milestoneId === milestoneId);
    return {
      summary: this.summaryOf(milestone, tasks),
      openTasks: this.taskListService.openOf(own, today),
      closedTasks: this.taskListService.closedOf(own, today),
    };
  }

  private summaryOf(milestone: Milestone, tasks: readonly Task[]): MilestoneSummary {
    const own = tasks.filter((task) => task.milestoneId === milestone.id);
    const closedCount = own.filter((task) => task.status === "closed").length;
    return {
      milestone,
      taskCount: own.length,
      closedCount,
      progress: own.length === 0 ? 0 : closedCount / own.length,
      expense: this.moneyOf(own, "expense"),
      income: this.moneyOf(own, "income"),
    };
  }

  private moneyOf(tasks: readonly Task[], direction: MoneyDirection): MilestoneMoney | null {
    const withMoney = tasks.filter((task) => task.money?.direction === direction);
    if (withMoney.length === 0) return null;
    const totalOf = (status: Task["status"]) =>
      withMoney
        .filter((task) => task.status === status)
        .reduce((total, task) => total + (task.money?.amountInCents ?? 0), 0);
    const settledInCents = totalOf("closed");
    const openInCents = totalOf("open");
    return { plannedInCents: settledInCents + openInCents, settledInCents, openInCents };
  }
}
