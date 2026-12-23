import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { MilestoneSummary } from "@prumo/shared/schemas/milestone.schema";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import { taskDueMapper } from "@/app/shared/task-due.mapper";

export type FoundView = {
  id: string;
  kind: "Tarefa" | "Milestone";
  title: string;
  detail: string;
  amount: string | null;
  path: string;
} & ({ task: ListedTask; milestone?: never } | { milestone: MilestoneSummary; task?: never });

function fromTask(task: ListedTask, today: string): FoundView {
  const due = taskDueMapper.toText(task, today) ?? "Sem prazo";
  return {
    id: task.id,
    kind: "Tarefa",
    title: task.title,
    detail: task.status === "closed" ? `${due} · Feita` : due,
    amount: task.money === null ? null : Money.ofCents(task.money.amountInCents).format(),
    path: `/tasks/${task.id}`,
    task,
  };
}

function fromMilestone(milestone: MilestoneSummary, today: string): FoundView {
  const { dueDate, closedDate } = milestone;
  const due = dueDate === null ? "Sem prazo" : `Prazo: ${describeDay(dueDate, today)}`;
  return {
    id: milestone.id,
    kind: "Milestone",
    title: milestone.title,
    detail: closedDate === null ? due : `${due} · Fechado`,
    amount: null,
    path: `/milestones/${milestone.id}`,
    milestone,
  };
}

export const foundMapper = { fromTask, fromMilestone };
