import { taskRowView } from "@/app/shared/task-row";
import type { MilestoneDetail, MilestoneMoney } from "@/controllers/milestone.controller";
import { describeShortDate } from "@/helpers/day-labels";
import { Money } from "@/helpers/money";

/* Como a tela mostra um milestone. */

/** Previsto, já pago (ou recebido) e o que falta, num dos sentidos do dinheiro. */
type MoneyTilesView = {
  key: "expense" | "income";
  tiles: Array<{ label: string; text: string; isOpen: boolean }>;
};

function moneyTiles(key: MoneyTilesView["key"], money: MilestoneMoney | null): MoneyTilesView[] {
  if (money === null) return [];
  const whole = (cents: number) => Money.ofCents(cents).formatWhole();
  const [settledLabel, openLabel] =
    key === "expense" ? ["Já pago", "Falta pagar"] : ["Já recebido", "Falta receber"];
  return [
    {
      key,
      tiles: [
        { label: "Previsto", text: whole(money.plannedInCents), isOpen: false },
        { label: settledLabel as string, text: whole(money.settledInCents), isOpen: false },
        { label: openLabel as string, text: whole(money.openInCents), isOpen: true },
      ],
    },
  ];
}

export function milestonePageView(
  { summary, openTasks, closedTasks }: MilestoneDetail,
  today: string,
) {
  const { milestone, taskCount, closedCount, expense, income } = summary;
  const countText =
    taskCount === 0
      ? "Nenhuma tarefa ainda"
      : `${closedCount} de ${taskCount} ${taskCount === 1 ? "tarefa fechada" : "tarefas fechadas"}`;
  const dateText =
    milestone.closedDate !== null
      ? `, fechado em ${describeShortDate(milestone.closedDate, today)}`
      : milestone.dueDate !== null
        ? `, até ${describeShortDate(milestone.dueDate, today)}`
        : "";
  return {
    milestone,
    title: milestone.title,
    isClosed: milestone.closedDate !== null,
    /** "2 de 5 tarefas fechadas, até 30 jan" */
    summaryText: `${countText}${dateText}`,
    money: [...moneyTiles("expense", expense), ...moneyTiles("income", income)],
    openRows: openTasks.map((task) => taskRowView(task, today)),
    closedRows: closedTasks.map((task) => taskRowView(task, today)),
  };
}
