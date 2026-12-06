import { transactionRowView } from "@/app/shared/transaction-row";
import { describeDay } from "@/helpers/day-labels";
import type { Envelope } from "@/schemas/envelope.schema";
import type { Task } from "@/schemas/task.schema";
import type { Transaction, TransactionKind } from "@/schemas/transaction.schema";
import { type HistoryEvent, HistoryEventsService } from "@/services/history-events.service";

export type TimelineRowView = {
  id: string;
  kind: TransactionKind | "task";
  title: string;
  /** O envelope, "Receita", "Aporte em meta" ou "Tarefa concluída". */
  detail: string;
  /** "− R$ 38,40"; `null` para a tarefa concluída sem valor lançado. */
  signedAmountText: string | null;
  /** O lançamento veio de uma tarefa concluída. */
  isFromTask: boolean;
};

export type TimelineDayGroup = { dayText: string; rows: TimelineRowView[] };

export type TimelineData = { groups: TimelineDayGroup[]; hasMore: boolean };

const historyEventsService = new HistoryEventsService();

function timelineRowView(event: HistoryEvent, envelopes: readonly Envelope[]): TimelineRowView {
  if (event.source === "task") {
    return {
      id: event.task.id,
      kind: "task",
      title: event.task.title,
      detail: "Tarefa concluída",
      signedAmountText: null,
      isFromTask: false,
    };
  }
  const row = transactionRowView(event.transaction, envelopes);
  return {
    id: row.id,
    kind: row.kind,
    title: row.description,
    detail: row.categoryName,
    signedAmountText: row.signedAmountText,
    isFromTask: row.isFromTask,
  };
}

/** A cronologia: os `limit` eventos mais recentes, agrupados por dia, e se há mais. */
export function timelineView(
  transactions: readonly Transaction[],
  envelopes: readonly Envelope[],
  tasks: readonly Task[],
  today: string,
  limit: number,
): TimelineData {
  const events = historyEventsService.of(transactions, tasks);
  const groups: Array<TimelineDayGroup & { date: string }> = [];
  for (const event of events.slice(0, limit)) {
    const row = timelineRowView(event, envelopes);
    const lastGroup = groups.at(-1);
    if (lastGroup?.date === event.date) lastGroup.rows.push(row);
    else {
      groups.push({ date: event.date, dayText: describeDay(event.date, today), rows: [row] });
    }
  }
  return {
    groups: groups.map(({ dayText, rows }) => ({ dayText, rows })),
    hasMore: events.length > limit,
  };
}
