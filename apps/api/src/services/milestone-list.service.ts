import type {
  Milestone,
  MilestoneMoney,
  MilestoneSummary,
} from "@prumo/shared/schemas/milestone.schema";
import type { MoneyDirection, Task, TaskStatus } from "@prumo/shared/schemas/task.schema";

/** O andamento e o dinheiro de cada milestone, somados das tarefas dele. */
export class MilestoneListService {
  /** Os abertos por prazo (sem prazo por último); depois os fechados, do mais recente. */
  of(milestones: readonly Milestone[], tasks: readonly Task[]): MilestoneSummary[] {
    const open = milestones
      .filter((milestone) => milestone.closedDate === null)
      .sort((first, second) => (first.dueDate ?? "9").localeCompare(second.dueDate ?? "9"));
    const closed = milestones
      .filter((milestone) => milestone.closedDate !== null)
      .sort((first, second) => (second.closedDate ?? "").localeCompare(first.closedDate ?? ""));
    return [...open, ...closed].map((milestone) => this.summaryOf(milestone, tasks));
  }

  looseOpenCount(tasks: readonly Task[]): number {
    return tasks.filter((task) => task.milestoneId === null && task.status === "open").length;
  }

  private summaryOf(milestone: Milestone, tasks: readonly Task[]): MilestoneSummary {
    const own = tasks.filter((task) => task.milestoneId === milestone.id);
    const closedCount = own.filter((task) => task.status === "closed").length;
    return {
      ...milestone,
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
    const totalOf = (status: TaskStatus) =>
      withMoney
        .filter((task) => task.status === status)
        .reduce((total, task) => total + (task.money?.amountInCents ?? 0), 0);
    const settledInCents = totalOf("closed");
    const openInCents = totalOf("open");
    return { plannedInCents: settledInCents + openInCents, settledInCents, openInCents };
  }
}
