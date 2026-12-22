import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { LedgerEntry } from "@prumo/shared/schemas/finance.schema";
import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import type { AmountView } from "@/app/components/molecules/list-row";
import { taskDueMapper } from "@/app/shared/task-due.mapper";

/** Uma linha que leva à tarefa de onde o valor vem. */
export type MoneyRowView = { taskId: string; title: string; detail: string; amount: AmountView };

export type EntryDayGroup = { dayText: string; rows: MoneyRowView[] };

/** As tarefas abertas com valor: "Reforma do quarto, Amanhã". */
function pendingRows(
  tasks: readonly ListedTask[],
  milestones: readonly Milestone[],
  today: string,
): MoneyRowView[] {
  return tasks.flatMap((task) => {
    if (task.money === null) return [];
    const milestone = milestones.find(({ id }) => id === task.milestoneId);
    const dueText = taskDueMapper.toText(task, today) ?? "Sem prazo";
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
function entryDayGroups(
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

export const moneyRowMapper = { toPendingRows: pendingRows, toDayGroups: entryDayGroups };
