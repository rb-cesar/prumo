import { describeDay } from "@prumo/shared/helpers/day-labels";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { HistoryEvent, HistoryResponse } from "@prumo/shared/schemas/history.schema";
import type { TransactionKind } from "@prumo/shared/schemas/transaction.schema";
import { transactionMapper } from "@/app/shared/transaction.mapper";

type HistoryTimeline = HistoryResponse["timeline"];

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
  const row = transactionMapper.toRowView(event.transaction, envelopes);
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
function toView(timeline: HistoryTimeline, today: string): TimelineData {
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

export const timelineViewMapper = { toView };
