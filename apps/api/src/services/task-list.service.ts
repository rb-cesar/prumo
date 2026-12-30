import { daysBetween } from "@prumo/shared/helpers/iso-date";
import type { ListedTask, Task, TaskPriority } from "@prumo/shared/schemas/task.schema";

const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

/** Por prazo (sem prazo por último) e, no empate, por prioridade. */
function byDueDate(first: Task, second: Task): number {
  const byDate = (first.dueDate ?? "9").localeCompare(second.dueDate ?? "9");
  return byDate !== 0 ? byDate : PRIORITY_RANK[first.priority] - PRIORITY_RANK[second.priority];
}

function byLatestClosing(first: Task, second: Task): number {
  return (second.closedDate ?? "").localeCompare(first.closedDate ?? "");
}

/** A tarefa com as contas do dia; a agenda quem diz é o `TaskService`. */
type DatedTask = Omit<ListedTask, "inCalendar">;

/** A ordem da lista de tarefas e o que se calcula de cada uma. */
export class TaskListService {
  /** As abertas, e depois as fechadas. */
  of(tasks: readonly Task[], today: string): DatedTask[] {
    const open = tasks.filter((task) => task.status === "open").sort(byDueDate);
    const closed = tasks.filter((task) => task.status === "closed").sort(byLatestClosing);
    return [...open, ...closed].map((task) => this.listed(task, today));
  }

  private listed(task: Task, today: string): DatedTask {
    const { dueDate, status } = task;
    const isForToday = status === "open" && dueDate !== null && dueDate <= today;
    const isOverdue = isForToday && dueDate < today;
    return { ...task, isForToday, overdueDays: isOverdue ? daysBetween(dueDate, today) : null };
  }
}
