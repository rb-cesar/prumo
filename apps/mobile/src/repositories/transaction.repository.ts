import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import { type Transaction, transactionRowSchema } from "../schemas/transaction.schema";

/** A ponte entre o app e os lançamentos guardados: gastos, entradas e aportes. */
export type TransactionRepository = {
  list(): Promise<Transaction[]>;
  save(transaction: Transaction): Promise<void>;
  /** Grava vários de uma vez: todos ou nenhum (chat.md, BR-C02). */
  saveAll(transactions: readonly Transaction[]): Promise<void>;
  /** Apaga marcando `deletedAt`, para a exclusão poder viajar numa sincronização futura. */
  remove(transactionId: string): Promise<void>;
  /** Apaga os lançamentos que uma tarefa gerou ao ser concluída (ao reabri-la). */
  removeOfTask(taskId: string): Promise<void>;
};

export class SqliteTransactionRepository implements TransactionRepository {
  private readonly database: SqlDatabase;
  private readonly clock: Clock;

  constructor(database: SqlDatabase = appDatabase, clock: Clock = new SystemClock()) {
    this.database = database;
    this.clock = clock;
  }

  async list(): Promise<Transaction[]> {
    const rows = await this.database.queryAll<unknown>(
      `SELECT id, kind, amount_in_cents, date, description, envelope_id, task_id, goal_id
         FROM transactions WHERE deleted_at IS NULL`,
    );
    return rows.map((row) => transactionRowSchema.parse(row));
  }

  save(transaction: Transaction): Promise<void> {
    return this.saveAll([transaction]);
  }

  /** Um comando só para todas as linhas: o SQLite grava todas ou nenhuma. */
  async saveAll(transactions: readonly Transaction[]): Promise<void> {
    if (transactions.length === 0) return;
    const updatedAt = this.clock.now().toISOString();
    const rowPlaceholders = transactions.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)").join(", ");
    const parameters = transactions.flatMap((transaction) => [
      transaction.id,
      transaction.kind,
      transaction.amountInCents,
      transaction.date,
      transaction.description,
      transaction.envelopeId,
      transaction.taskId,
      transaction.goalId,
      updatedAt,
    ]);
    await this.database.run(
      `INSERT INTO transactions (id, kind, amount_in_cents, date, description, envelope_id,
                                 task_id, goal_id, updated_at, deleted_at)
       VALUES ${rowPlaceholders}
       ON CONFLICT (id) DO UPDATE SET
         kind = excluded.kind, amount_in_cents = excluded.amount_in_cents, date = excluded.date,
         description = excluded.description, envelope_id = excluded.envelope_id,
         task_id = excluded.task_id, goal_id = excluded.goal_id,
         updated_at = excluded.updated_at, deleted_at = NULL`,
      parameters,
    );
  }

  async remove(transactionId: string): Promise<void> {
    const removedAt = this.clock.now().toISOString();
    await this.database.run("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [
      removedAt,
      removedAt,
      transactionId,
    ]);
  }

  async removeOfTask(taskId: string): Promise<void> {
    const removedAt = this.clock.now().toISOString();
    await this.database.run(
      `UPDATE transactions SET deleted_at = ?, updated_at = ?
        WHERE task_id = ? AND deleted_at IS NULL`,
      [removedAt, removedAt, taskId],
    );
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryTransactionRepository implements TransactionRepository {
  private readonly transactionsById: Map<string, Transaction>;

  constructor(seed: readonly Transaction[] = []) {
    this.transactionsById = new Map(seed.map((transaction) => [transaction.id, transaction]));
  }

  async list(): Promise<Transaction[]> {
    return [...this.transactionsById.values()];
  }

  async save(transaction: Transaction): Promise<void> {
    this.transactionsById.set(transaction.id, transaction);
  }

  async saveAll(transactions: readonly Transaction[]): Promise<void> {
    for (const transaction of transactions) this.transactionsById.set(transaction.id, transaction);
  }

  async remove(transactionId: string): Promise<void> {
    this.transactionsById.delete(transactionId);
  }

  async removeOfTask(taskId: string): Promise<void> {
    for (const transaction of [...this.transactionsById.values()]) {
      if (transaction.taskId === taskId) this.transactionsById.delete(transaction.id);
    }
  }
}
