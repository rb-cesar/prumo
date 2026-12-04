import type { Task } from "../../schemas/task.schema";
import type { Transaction } from "../../schemas/transaction.schema";

export type HistoryEvent =
  | { source: "transaction"; date: string; transaction: Transaction }
  | { source: "task"; date: string; task: Task };

/**
 * Lançamentos e tarefas concluídas na mesma linha do tempo, do mais novo para o mais antigo
 * (BR-H05). A tarefa que gerou um lançamento aparece só pelo lançamento. Imutável.
 */
export class HistoryEvents {
  private readonly eventsNewestFirst: HistoryEvent[];

  constructor(transactions: readonly Transaction[], tasks: readonly Task[]) {
    const moneyEvents = transactions.map(
      (transaction): HistoryEvent => ({
        source: "transaction",
        date: transaction.date,
        transaction,
      }),
    );

    const taskIdsWithTransaction = new Set(
      transactions.map((transaction) => transaction.taskId).filter((id) => id !== null),
    );
    const taskEvents = tasks.flatMap((task): HistoryEvent[] => {
      const { doneDate } = task;
      const countsByItself = task.stage === "done" && !taskIdsWithTransaction.has(task.id);
      return countsByItself && doneDate !== null ? [{ source: "task", date: doneDate, task }] : [];
    });

    this.eventsNewestFirst = [...moneyEvents, ...taskEvents].sort((first, second) =>
      second.date.localeCompare(first.date),
    );
  }

  get count(): number {
    return this.eventsNewestFirst.length;
  }

  newest(limit: number): HistoryEvent[] {
    return this.eventsNewestFirst.slice(0, limit);
  }
}
