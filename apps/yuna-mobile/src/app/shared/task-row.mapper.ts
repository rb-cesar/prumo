import { describeShortDate } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import { taskDueMapper } from "./task-due.mapper";

/* A tarefa tem um formato só em todo lugar: círculo, título, data e o valor à direita. */

export type TaskRowView = {
  id: string;
  title: string;
  isClosed: boolean;
  isLate: boolean;
  detail: string | null;
  amount: { text: string; isIncome: boolean } | null;
};

function detailOf(task: ListedTask, today: string): string | null {
  const { closedDate, money, overdueDays } = task;
  if (closedDate !== null) {
    const verb = money === null ? "Fechada" : money.direction === "income" ? "Recebido" : "Pago";
    return `${verb} em ${describeShortDate(closedDate, today)}`;
  }
  if (overdueDays !== null) {
    return `Atrasada ${overdueDays} ${overdueDays === 1 ? "dia" : "dias"}`;
  }
  return taskDueMapper.toText(task, today);
}

function amountOf({ money }: ListedTask): TaskRowView["amount"] {
  if (money === null) return null;
  const isIncome = money.direction === "income";
  const sign = isIncome ? "+" : "−";
  return { text: `${sign} ${Money.ofCents(money.amountInCents).format()}`, isIncome };
}

function toView(task: ListedTask, today: string): TaskRowView {
  return {
    id: task.id,
    title: task.title,
    isClosed: task.status === "closed",
    isLate: task.overdueDays !== null,
    detail: detailOf(task, today),
    amount: amountOf(task),
  };
}

export const taskRowMapper = { toView };
