import type { AmountView } from "@/app/components/molecules/list-row";
import { taskDueText } from "@/app/shared/task-due";
import type { LedgerEntry } from "@/controllers/finance.controller";
import type { DatedTask } from "@/controllers/task.controller";
import { describeDay } from "@/helpers/day-labels";
import { Money } from "@/helpers/money";
import type { Envelope } from "@/schemas/envelope.schema";
import type { Milestone } from "@/schemas/milestone.schema";

/** Uma linha que leva à tarefa de onde o valor vem. */
export type MoneyRowView = { taskId: string; title: string; detail: string; amount: AmountView };

export type EntryDayGroup = { dayText: string; rows: MoneyRowView[] };

/** As tarefas abertas com valor: "Reforma do quarto, Amanhã". */
export function pendingRows(
  tasks: readonly DatedTask[],
  milestones: readonly Milestone[],
  today: string,
): MoneyRowView[] {
  return tasks.flatMap((task) => {
    if (task.money === null) return [];
    const milestone = milestones.find(({ id }) => id === task.milestoneId);
    const dueText = taskDueText(task, today) ?? "Sem prazo";
    const isIncome = task.money.direction === "income";
    return [
      {
        taskId: task.id,
        title: task.title,
        detail: [milestone?.title, task.overdueDays === null ? dueText : `${dueText}, atrasada`]
          .filter((part) => part !== undefined)
          .join(", "),
        amount: {
          text: Money.ofCents(task.money.amountInCents).format(),
          label: isIncome ? "a receber" : "a pagar",
          isIncome,
        },
      },
    ];
  });
}

/** BR-F09: o que foi pago e recebido, por dia; `entries` já vem do mais novo para o mais antigo. */
export function entryDayGroups(
  entries: readonly LedgerEntry[],
  envelopes: readonly Envelope[],
  today: string,
): EntryDayGroup[] {
  const groups = new Map<string, MoneyRowView[]>();
  for (const { taskId, title, date, direction, amountInCents, envelopeId } of entries) {
    const isIncome = direction === "income";
    const envelopeName = envelopes.find(({ id }) => id === envelopeId)?.name ?? "Sem envelope";
    const row: MoneyRowView = {
      taskId,
      title,
      detail: isIncome ? "Receita" : envelopeName,
      amount: {
        text: Money.ofCents(amountInCents).format(),
        label: isIncome ? "recebido" : "pago",
        isIncome,
      },
    };
    groups.set(date, [...(groups.get(date) ?? []), row]);
  }
  return [...groups].map(([date, rows]) => ({ dayText: describeDay(date, today), rows }));
}
