import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import type { Database } from "../infra/database/database.ts";
import type { TransactionMapper } from "../mappers/transaction.mapper.ts";
import type { TransactionModel } from "../models/transaction.model.ts";

/** A ponte com os lançamentos guardados. */
export type TransactionRepository = {
  /** Todos, na ordem em que foram gravados. */
  list(): Promise<Transaction[]>;
  /** Só os aportes, de todas as metas, inclusive as excluídas. */
  listContributions(): Promise<Transaction[]>;
  save(transaction: Transaction): Promise<void>;
  /** Só marca como excluído: um pedido repetido não o traz de volta. */
  remove(transactionId: string): Promise<void>;
  /** O mesmo, para o que a tarefa gerou (BR-T03: reabrir desfaz o lançamento). */
  removeOfTask(taskId: string): Promise<void>;
};

export class PostgresTransactionRepository implements TransactionRepository {
  private readonly database: Database;
  private readonly mapper: TransactionMapper;

  constructor(database: Database, mapper: TransactionMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async list(): Promise<Transaction[]> {
    const rows = await this.database<TransactionModel[]>`
      SELECT id, kind, description, amount_in_cents, date, envelope_id, goal_id, task_id
        FROM transactions
       WHERE deleted_at IS NULL
       ORDER BY updated_at, id
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async listContributions(): Promise<Transaction[]> {
    const rows = await this.database<TransactionModel[]>`
      SELECT id, kind, description, amount_in_cents, date, envelope_id, goal_id, task_id
        FROM transactions
       WHERE goal_id IS NOT NULL AND deleted_at IS NULL
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async save(transaction: Transaction): Promise<void> {
    const row = this.mapper.toDatabase(transaction);
    await this.database`
      INSERT INTO transactions (id, kind, description, amount_in_cents, date, envelope_id,
                                goal_id, task_id)
      VALUES (${row.id}, ${row.kind}, ${row.description}, ${row.amount_in_cents}, ${row.date},
              ${row.envelope_id}, ${row.goal_id}, ${row.task_id})
      ON CONFLICT (id) DO UPDATE SET
        kind = excluded.kind,
        description = excluded.description,
        amount_in_cents = excluded.amount_in_cents,
        date = excluded.date,
        envelope_id = excluded.envelope_id,
        goal_id = excluded.goal_id,
        task_id = excluded.task_id,
        updated_at = now()
    `;
  }

  async remove(transactionId: string): Promise<void> {
    await this.database`
      UPDATE transactions
         SET deleted_at = now(), updated_at = now()
       WHERE id = ${transactionId} AND deleted_at IS NULL
    `;
  }

  async removeOfTask(taskId: string): Promise<void> {
    await this.database`
      UPDATE transactions
         SET deleted_at = now(), updated_at = now()
       WHERE task_id = ${taskId} AND deleted_at IS NULL
    `;
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryTransactionRepository implements TransactionRepository {
  private readonly transactionsById = new Map<string, Transaction>();
  private readonly removedIds = new Set<string>();

  async list(): Promise<Transaction[]> {
    return [...this.transactionsById.values()].filter(({ id }) => !this.removedIds.has(id));
  }

  async listContributions(): Promise<Transaction[]> {
    return (await this.list()).filter((transaction) => transaction.goalId !== null);
  }

  async save(transaction: Transaction): Promise<void> {
    this.transactionsById.set(transaction.id, transaction);
  }

  async remove(transactionId: string): Promise<void> {
    this.removedIds.add(transactionId);
  }

  async removeOfTask(taskId: string): Promise<void> {
    for (const transaction of this.transactionsById.values()) {
      if (transaction.taskId === taskId) this.removedIds.add(transaction.id);
    }
  }
}
