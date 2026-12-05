import { describeDay } from "../../../../helpers/day-labels";
import type { Envelope } from "../../../../schemas/envelope.schema";
import type { Task } from "../../../../schemas/task.schema";
import type { Transaction, TransactionKind } from "../../../../schemas/transaction.schema";
import {
  type HistoryEvent,
  HistoryEventsService,
} from "../../../../services/history-events.service";
import { TransactionRow } from "../../../shared/transaction-row";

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

const historyEventsService = new HistoryEventsService();

/** A cronologia como a tela de histórico a mostra. Imutável. */
export class Timeline {
  private readonly events: HistoryEvent[];
  private readonly envelopes: readonly Envelope[];
  private readonly today: string;

  constructor(
    transactions: readonly Transaction[],
    envelopes: readonly Envelope[],
    tasks: readonly Task[],
    today: string,
  ) {
    this.events = historyEventsService.of(transactions, tasks);
    this.envelopes = envelopes;
    this.today = today;
  }

  get count(): number {
    return this.events.length;
  }

  /** Os `limit` eventos mais recentes, agrupados por dia. */
  toDayGroups(limit: number): TimelineDayGroup[] {
    const groups: Array<TimelineDayGroup & { date: string }> = [];
    for (const event of this.events.slice(0, limit)) {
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
        detail: "Tarefa concluída",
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
