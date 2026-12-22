import type { ChipView } from "@/app/components/atoms/chip";
import type { AmountView } from "@/app/components/molecules/list-row";
import type { DatedTask } from "@/controllers/task.controller";
import { describeShortDate } from "@/helpers/day-labels";
import { Money } from "@/helpers/money";
import type { Task, TaskPriority } from "@/schemas/task.schema";
import { taskDueText } from "./task-due";

/* Como as listas mostram uma tarefa. */

export type TaskRowView = {
  id: string;
  title: string;
  isClosed: boolean;
  chips: ChipView[];
  amount: AmountView | null;
};

/** "Pago em 12 dez", "Recebido em 12 dez" ou, sem valor, "Fechada em 12 dez". `null` se está aberta. */
export function closingText({ closedDate, money }: Task, today: string): string | null {
  if (closedDate === null) return null;
  const verb = money === null ? "Fechada" : money.direction === "income" ? "Recebido" : "Pago";
  return `${verb} em ${describeShortDate(closedDate, today)}`;
}

/** Os selos: o fechamento, se está fechada; senão o prazo (ou o atraso) e a prioridade alta. */
export function taskChips(task: DatedTask, today: string): ChipView[] {
  const closing = closingText(task, today);
  if (closing !== null) return [{ text: closing, tone: task.money === null ? null : "pos" }];

  const { overdueDays } = task;
  const dueChip: ChipView =
    overdueDays === null
      ? {
          text: taskDueText(task, today) ?? "Sem prazo",
          tone: task.dueDate === today ? "near" : null,
        }
      : { text: `Atrasada ${overdueDays} ${overdueDays === 1 ? "dia" : "dias"}`, tone: "neg" };
  return task.priority === "high" ? [dueChip, { text: "Alta", tone: "near" }] : [dueChip];
}

/** Aberta, "a pagar" ou "a receber"; fechada, "despesa" ou "receita". `null` se não tem valor. */
export function taskAmount({ money, status }: Task): AmountView | null {
  if (money === null) return null;
  const isIncome = money.direction === "income";
  const openLabel = isIncome ? "a receber" : "a pagar";
  return {
    text: Money.ofCents(money.amountInCents).format(),
    label: status === "open" ? openLabel : isIncome ? "receita" : "despesa",
    isIncome,
  };
}

export function taskRowView(task: DatedTask, today: string): TaskRowView {
  return {
    id: task.id,
    title: task.title,
    isClosed: task.status === "closed",
    chips: taskChips(task, today),
    amount: taskAmount(task),
  };
}

export const PRIORITY_OPTIONS: ReadonlyArray<{ value: TaskPriority; label: string }> = [
  { value: "high", label: "Alta" },
  { value: "medium", label: "Média" },
  { value: "low", label: "Baixa" },
];
