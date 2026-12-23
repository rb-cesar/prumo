import { describeShortDate } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { MilestoneSummary } from "@prumo/shared/schemas/milestone.schema";

export type MilestoneCardView = {
  id: string;
  title: string;
  /** "até 30 jan", ou "fechado em 12 dez". `null` se não tem prazo. */
  dateText: string | null;
  isLate: boolean;
  /** De 0 a 1. */
  progress: number;
  /** "2 de 5 tarefas" */
  countText: string;
  /** "R$ 590,00 a pagar", "R$ 600,00 a receber"; vazio se não falta nada. */
  openMoney: Array<{ text: string; isIncome: boolean }>;
  /** O que dizer quando não falta pagar nem receber. */
  moneyNoteText: string;
};

function milestoneCardView(summary: MilestoneSummary, today: string): MilestoneCardView {
  const { dueDate, closedDate, taskCount, closedCount, progress, expense, income } = summary;
  const openMoney = [
    { money: expense, label: "a pagar", isIncome: false },
    { money: income, label: "a receber", isIncome: true },
  ].flatMap(({ money, label, isIncome }) =>
    money === null || money.openInCents === 0
      ? []
      : [{ text: `${Money.ofCents(money.openInCents).format()} ${label}`, isIncome }],
  );
  const dueText = dueDate === null ? null : `até ${describeShortDate(dueDate, today)}`;
  return {
    id: summary.id,
    title: summary.title,
    dateText: closedDate === null ? dueText : `fechado em ${describeShortDate(closedDate, today)}`,
    isLate: closedDate === null && dueDate !== null && dueDate < today,
    progress,
    countText:
      taskCount === 0
        ? "nenhuma tarefa"
        : `${closedCount} de ${taskCount} ${taskCount === 1 ? "tarefa" : "tarefas"}`,
    openMoney,
    moneyNoteText: expense === null && income === null ? "sem valor" : "nada em aberto",
  };
}

export const milestoneCardMapper = { toView: milestoneCardView };
