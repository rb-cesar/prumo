import { daysBetween } from "../helpers/iso-date";
import type { Task, TaskPriority } from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";

/** `loose`: as que não estão em nenhum milestone. */
export type TaskFilter = "open" | "money" | "high" | "loose" | "closed";

/** A tarefa com o atraso dela já calculado, como as listas a mostram. */
export type DatedTask = Task &
  Readonly<{
    /** Dias de atraso; `null` se não está atrasada. */
    overdueDays: number | null;
  }>;

const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

/** Por prazo (sem prazo por último) e, no empate, por prioridade. */
function byDueDate(first: Task, second: Task): number {
  const byDate = (first.dueDate ?? "9").localeCompare(second.dueDate ?? "9");
  return byDate !== 0 ? byDate : PRIORITY_RANK[first.priority] - PRIORITY_RANK[second.priority];
}

/** Os recortes e a ordem das listas de tarefas. "Hoje" entra por parâmetro. */
export class TaskListService extends ServiceBase {
  openOf(tasks: readonly Task[], today: string): DatedTask[] {
    return this.dated(tasks.filter((task) => task.status === "open").sort(byDueDate), today);
  }

  /** Da fechada mais recente para a mais antiga. */
  closedOf(tasks: readonly Task[], today: string): DatedTask[] {
    const closed = tasks
      .filter((task) => task.status === "closed")
      .sort((first, second) => (second.closedDate ?? "").localeCompare(first.closedDate ?? ""));
    return this.dated(closed, today);
  }

  /** Para hoje: as abertas com prazo de hoje ou vencido. */
  forToday(tasks: readonly Task[], today: string): DatedTask[] {
    return this.openOf(tasks, today).filter(({ dueDate }) => dueDate !== null && dueDate <= today);
  }

  matching(tasks: readonly Task[], filter: TaskFilter, today: string): DatedTask[] {
    if (filter === "closed") return this.closedOf(tasks, today);
    const open = this.openOf(tasks, today);
    if (filter === "money") return open.filter((task) => task.money !== null);
    if (filter === "high") return open.filter((task) => task.priority === "high");
    if (filter === "loose") return open.filter((task) => task.milestoneId === null);
    return open;
  }

  /** `null` quando não há tarefa com esse id. */
  detailOf(tasks: readonly Task[], taskId: string, today: string): DatedTask | null {
    return (
      this.dated(
        tasks.filter((task) => task.id === taskId),
        today,
      )[0] ?? null
    );
  }

  private dated(tasks: readonly Task[], today: string): DatedTask[] {
    return tasks.map((task) => ({ ...task, overdueDays: overdueDaysOf(task, today) }));
  }
}

function overdueDaysOf({ dueDate, status }: Task, today: string): number | null {
  if (dueDate === null || status === "closed" || dueDate >= today) return null;
  return daysBetween(dueDate, today);
}
