/* Como uma tarefa aparece nas listas, igual em todas as telas. */

import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";

export type TaskChipView = { text: string; tone: "neg" | "near" | null };

export type TaskMoneyView = {
  amountText: string;
  label: string;
  direction: "expense" | "income";
};

/** "Hoje · 20:30", "Amanhã" ou "dom, 15 nov · 09:00". `null` quando não há prazo. */
function toDueText(task: Pick<ListedTask, "dueDate" | "dueTime">, today: string): string | null {
  const { dueDate, dueTime } = task;
  if (dueDate === null) return null;
  const dayText = describeDay(dueDate, today);
  return dueTime === null ? dayText : `${dayText} · ${dueTime}`;
}

/** Os selos de uma tarefa aberta: o prazo (ou o atraso) e a prioridade alta. */
function toChips(task: ListedTask, today: string): TaskChipView[] {
  const chips: TaskChipView[] = [];
  const { overdueDays } = task;
  const dueText = toDueText(task, today);
  if (overdueDays !== null) {
    chips.push({
      text: `Atrasada ${overdueDays} ${overdueDays === 1 ? "dia" : "dias"}`,
      tone: "neg",
    });
  } else if (dueText !== null) {
    chips.push({ text: dueText, tone: task.dueDate === today ? "near" : null });
  }
  if (task.priority === "high") chips.push({ text: "Alta", tone: "near" });
  return chips;
}

/** `null` quando a tarefa não tem valor. */
function toMoneyView({ money, stage }: Pick<ListedTask, "money" | "stage">): TaskMoneyView | null {
  if (money === null) return null;
  const isDone = stage === "done";
  const openLabel = money.direction === "income" ? "a receber" : "a pagar";
  const doneLabel = money.direction === "income" ? "recebido" : "pago";
  return {
    amountText: Money.ofCents(money.amountInCents).format(),
    label: isDone ? doneLabel : openLabel,
    direction: money.direction,
  };
}

export const taskMapper = { toDueText, toChips, toMoneyView };
