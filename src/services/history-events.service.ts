import type { Task } from "../schemas/task.schema";
import type { Transaction } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";

export type HistoryEvent =
  | { source: "transaction"; date: string; transaction: Transaction }
  | { source: "task"; date: string; task: Task };

/** A linha do tempo do que aconteceu. */
export class HistoryEventsService extends ServiceBase {
  /**
   * Lançamentos e tarefas concluídas na mesma lista, do mais novo para o mais antigo (BR-H05). A
   * tarefa que gerou um lançamento aparece só pelo lançamento.
   */
  of(transactions: readonly Transaction[], tasks: readonly Task[]): HistoryEvent[] {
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

    return [...moneyEvents, ...taskEvents].sort((first, second) =>
      second.date.localeCompare(first.date),
    );
  }
}
