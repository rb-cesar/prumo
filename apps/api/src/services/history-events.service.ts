import type { HistoryEvent } from "@prumo/shared/schemas/history.schema";
import type { Task } from "@prumo/shared/schemas/task.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";

export class HistoryEventsService {
  /** BR-H05. A tarefa que gerou um lançamento aparece só pelo lançamento. */
  of(transactions: readonly Transaction[], tasks: readonly Task[]): HistoryEvent[] {
    const moneyEvents = transactions.map(
      (transaction): HistoryEvent => ({
        source: "transaction",
        date: transaction.date,
        transaction,
      }),
    );

    const taskIdsWithTransaction = new Set(transactions.map((transaction) => transaction.taskId));
    const taskEvents = tasks.flatMap((task): HistoryEvent[] => {
      const { stage, doneDate } = task;
      if (stage !== "done" || doneDate === null || taskIdsWithTransaction.has(task.id)) return [];
      return [{ source: "task", date: doneDate, task }];
    });

    return [...moneyEvents, ...taskEvents].sort((first, second) =>
      second.date.localeCompare(first.date),
    );
  }
}
