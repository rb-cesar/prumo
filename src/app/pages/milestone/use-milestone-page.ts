import { useState } from "react";
import { useParams } from "react-router-dom";
import { taskRowView } from "@/app/shared/task-row";
import {
  type MilestoneDetail,
  type MilestoneMoney,
  useMilestoneController,
} from "@/controllers/milestone.controller";
import { describeShortDate } from "@/helpers/day-labels";
import { Money } from "@/helpers/money";

/** Previsto, já pago (ou recebido) e o que falta, num dos sentidos do dinheiro. */
export type MoneyTilesView = {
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

export function useMilestonePage() {
  const { milestoneId = "" } = useParams();
  const milestones = useMilestoneController();
  const [openSheet, setOpenSheet] = useState<"task" | "edit" | null>(null);
  const detail = milestones.detailOf(milestoneId);

  return {
    state: { status: milestones.status, openSheet },
    /** `null` enquanto carrega, se não carregou ou se o milestone não existe. */
    view: detail === null ? null : milestonePageView(detail, milestones.today),
    controls: {
      openTaskForm: () => setOpenSheet("task"),
      openEditForm: () => setOpenSheet("edit"),
      closeSheet: () => setOpenSheet(null),
    },
    actions: {
      toggleClosed(): void {
        const isClosed = detail?.summary.milestone.closedDate !== null;
        void (isClosed ? milestones.reopen(milestoneId) : milestones.close(milestoneId));
      },
    },
  };
}
