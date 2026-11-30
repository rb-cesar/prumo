import type { Envelope } from "../../../domain/finance/envelope";
import type { Transaction, TransactionKind } from "../../../domain/finance/transaction";
import { type HistoryEvent, HistoryEvents } from "../../../domain/history/history-events";
import type { Task } from "../../../domain/tasks/task";
import { describeDay } from "../../../shared/day-labels";
import { TransactionRow } from "../../../shared/finance/transaction-row";

export type TimelineRowView = {
  id: string;
  kind: TransactionKind | "task";
  title: string;
  /** O envelope, "Receita", "Aporte em meta" ou "Pendência concluída". */
  detail: string;
  /** "− R$ 38,40"; `null` para a pendência concluída sem valor lançado. */
  signedAmountText: string | null;
  /** O lançamento veio de uma pendência concluída. */
  isFromTask: boolean;
};

export type TimelineDayGroup = { dayText: string; rows: TimelineRowView[] };

/** A cronologia como a tela de histórico a mostra. Imutável. */
export class Timeline {
  private readonly events: HistoryEvents;
  private readonly envelopes: readonly Envelope[];
  private readonly today: string;

  constructor(
    transactions: readonly Transaction[],
    envelopes: readonly Envelope[],
    tasks: readonly Task[],
    today: string,
  ) {
    this.events = new HistoryEvents(transactions, tasks);
    this.envelopes = envelopes;
    this.today = today;
  }

  get count(): number {
    return this.events.count;
  }

  /** Os `limit` eventos mais recentes, agrupados por dia. */
  toDayGroups(limit: number): TimelineDayGroup[] {
    const groups: Array<TimelineDayGroup & { date: string }> = [];
    for (const event of this.events.newest(limit)) {
      const row = this.rowViewOf(event);
      const lastGroup = groups.at(-1);
      if (lastGroup?.date === event.date) lastGroup.rows.push(row);
      else {
        groups.push({
          date: event.date,
          dayText: describeDay(event.date, this.today),
          rows: [row],
        });
      }
    }
    return groups.map(({ dayText, rows }) => ({ dayText, rows }));
  }

  private rowViewOf(event: HistoryEvent): TimelineRowView {
    if (event.source === "task") {
      return {
        id: event.task.id,
        kind: "task",
        title: event.task.title,
        detail: "Pendência concluída",
        signedAmountText: null,
        isFromTask: false,
      };
    }
    const row = new TransactionRow(event.transaction).toView(this.envelopes);
    return {
      id: row.id,
      kind: row.kind,
      title: row.description,
      detail: row.categoryName,
      signedAmountText: row.signedAmountText,
      isFromTask: row.isFromTask,
    };
  }
}
