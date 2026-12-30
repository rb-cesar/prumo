import { Money } from "@prumo/shared/helpers/money";
import type { MilestoneSummary } from "@prumo/shared/schemas/milestone.schema";
import type { ListedTask, MoneyDirection } from "@prumo/shared/schemas/task.schema";
import { type TaskRowView, taskRowMapper } from "@/app/shared/task-row.mapper";

/* A tela de tarefas: o que falta pagar e receber, e as tarefas separadas por milestone. */

export type TaskGroupView = { key: string; title: string; count: string; rows: TaskRowView[] };

function openTotal(tasks: readonly ListedTask[], direction: MoneyDirection): string {
  const cents = tasks
    .filter((task) => task.status === "open" && task.money?.direction === direction)
    .reduce((total, task) => total + (task.money?.amountInCents ?? 0), 0);
  return Money.ofCents(cents).formatWhole();
}

/** Primeiro os milestones, na ordem deles; as soltas no fim. Grupo sem tarefa no filtro não aparece. */
function groupsOf(
  shown: readonly ListedTask[],
  milestones: readonly MilestoneSummary[],
  today: string,
): TaskGroupView[] {
  const rowsOf = (milestoneId: string | null) =>
    shown
      .filter((task) => task.milestoneId === milestoneId)
      .map((task) => taskRowMapper.toView(task, today));
  const groups = milestones.map((milestone) => ({
    key: milestone.id,
    title: milestone.title,
    count: `${milestone.closedCount} de ${milestone.taskCount}`,
    rows: rowsOf(milestone.id),
  }));
  groups.push({ key: "loose", title: "Sem milestone", count: "", rows: rowsOf(null) });
  return groups.filter((group) => group.rows.length > 0);
}

export const tasksPageMapper = { toGroups: groupsOf, toOpenTotal: openTotal };
