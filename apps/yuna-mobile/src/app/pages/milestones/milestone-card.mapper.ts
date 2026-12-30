import { describeShortDate } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { MilestoneSummary } from "@prumo/shared/schemas/milestone.schema";

/* O cartão do milestone: nome, prazo, andamento e o que falta de dinheiro. */

export type MilestoneCardView = {
  id: string;
  title: string;
  detail: string;
  progress: number;
  toPay: string | null;
  toReceive: string | null;
};

function toView(milestone: MilestoneSummary, today: string): MilestoneCardView {
  const { taskCount, closedCount, closedDate, dueDate, expense, income } = milestone;
  const count = taskCount === 0 ? "Sem tarefas" : `${closedCount} de ${taskCount}`;
  const date =
    closedDate !== null
      ? ` · fechado em ${describeShortDate(closedDate, today)}`
      : dueDate !== null
        ? ` · até ${describeShortDate(dueDate, today)}`
        : "";
  const openText = (cents: number | undefined, label: string) =>
    cents ? `${label} ${Money.ofCents(cents).formatWhole()}` : null;
  return {
    id: milestone.id,
    title: milestone.title,
    detail: `${count}${date}`,
    progress: milestone.progress,
    toPay: openText(expense?.openInCents, "A pagar"),
    toReceive: openText(income?.openInCents, "A receber"),
  };
}

export const milestoneCardMapper = { toView };
