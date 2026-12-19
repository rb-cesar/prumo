import { describeDay } from "@prumo/shared/helpers/day-labels";
import { transactionRowView } from "@/app/shared/transaction-row";
import type { HistoryEvent, HistoryTimeline } from "@/controllers/cycle.controller";
import type { Envelope } from "@/schemas/envelope.schema";
import type { TransactionKind } from "@/schemas/transaction.schema";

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

/** A cronologia: os eventos recebidos, agrupados por dia, e se há mais. */
export function timelineView(timeline: HistoryTimeline, today: string): TimelineData {
  const groups: Array<TimelineDayGroup & { date: string }> = [];
  for (const event of timeline.events) {
    const row = timelineRowView(event, timeline.envelopes);
    const lastGroup = groups.at(-1);
    if (lastGroup?.date === event.date) lastGroup.rows.push(row);
    else {
      groups.push({ date: event.date, dayText: describeDay(event.date, today), rows: [row] });
    }
  }
  return {
    groups: groups.map(({ dayText, rows }) => ({ dayText, rows })),
    hasMore: timeline.hasMore,
  };
}
