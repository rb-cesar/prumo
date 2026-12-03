import { z } from "zod";
import { Envelope } from "../domain/finance/envelope";
import { Transaction } from "../domain/finance/transaction";
import type { Clock } from "../infra/clock";
import type { SqlDatabase } from "../infra/database/sql-database";

/** O que as telas enxergam do dinheiro guardado. A tela não sabe se por trás há SQL ou memória. */
export type TransactionsRepository = {
  listEnvelopes(): Promise<Envelope[]>;
  listTransactions(): Promise<Transaction[]>;
  saveTransaction(transaction: Transaction): Promise<void>;
  /** Grava vários de uma vez: todos ou nenhum (chat.md, BR-C02). */
  saveTransactions(transactions: readonly Transaction[]): Promise<void>;
  /** Apaga marcando `deletedAt`, para a exclusão poder viajar numa sincronização futura. */
  removeTransaction(transactionId: string): Promise<void>;
  /** Apaga os lançamentos que uma tarefa gerou ao ser concluída (ao reabri-la). */
  removeTransactionsOfTask(taskId: string): Promise<void>;
  /** `null` enquanto a pessoa ainda não informou o saldo inicial. */
  getOpeningBalanceInCents(): Promise<number | null>;
  saveOpeningBalanceInCents(amountInCents: number): Promise<void>;
};

/** Chaves das consultas: quem lê (o hook da tela) e quem invalida (a ação) usam as mesmas. */
export const transactionsKeys = { all: ["transactions"] as const };

// ---------------------------------------------------------------- linhas do banco

const envelopeRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  budget_in_cents: z.number().int(),
  is_fixed: z.union([z.literal(0), z.literal(1)]),
});

const transactionRowSchema = z.object({
  id: z.string(),
  kind: z.enum(["expense", "income", "saving"]),
  amount_in_cents: z.number().int(),
  date: z.string(),
  description: z.string(),
  envelope_id: z.string().nullable(),
  task_id: z.string().nullable(),
  goal_id: z.string().nullable(),
});

const openingBalanceRowSchema = z.object({ opening_balance_in_cents: z.number().int() });

/** Lê uma linha do banco como entrada não confiável: valida o formato e depois a regra. */
function envelopeFromRow(unknownRow: unknown): Envelope {
  const row = envelopeRowSchema.parse(unknownRow);
  return Envelope.fromRecord({
    id: row.id,
    name: row.name,
    budgetInCents: row.budget_in_cents,
    isFixed: row.is_fixed === 1,
  });
}

function transactionFromRow(unknownRow: unknown): Transaction {
  const row = transactionRowSchema.parse(unknownRow);
  return Transaction.fromRecord({
    id: row.id,
    kind: row.kind,
    amountInCents: row.amount_in_cents,
    date: row.date,
    description: row.description,
    envelopeId: row.envelope_id,
    taskId: row.task_id,
    goalId: row.goal_id,
  });
}

// ---------------------------------------------------------------- adaptador SQLite

export function createSqliteTransactionsRepository(
  database: SqlDatabase,
  clock: Clock,
): TransactionsRepository {
  /** Um comando só para todas as linhas: o SQLite grava todas ou nenhuma. */
  async function insertOrReplace(transactions: readonly Transaction[]): Promise<void> {
    if (transactions.length === 0) return;
    const updatedAt = clock.now().toISOString();
    const rowPlaceholders = transactions.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)").join(", ");
    const parameters = transactions.flatMap((transaction) => {
      const record = transaction.toRecord();
      return [
        record.id,
        record.kind,
        record.amountInCents,
        record.date,
        record.description,
        record.envelopeId,
        record.taskId,
        record.goalId,
        updatedAt,
      ];
    });
    await database.run(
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

  return {
    async listEnvelopes() {
      const rows = await database.queryAll<unknown>(
        `SELECT id, name, budget_in_cents, is_fixed
           FROM envelopes WHERE deleted_at IS NULL ORDER BY rowid`,
      );
      return rows.map(envelopeFromRow);
    },

    async listTransactions() {
      const rows = await database.queryAll<unknown>(
        `SELECT id, kind, amount_in_cents, date, description, envelope_id, task_id, goal_id
           FROM transactions WHERE deleted_at IS NULL`,
      );
      return rows.map(transactionFromRow);
    },

    async saveTransaction(transaction) {
      await insertOrReplace([transaction]);
    },

    saveTransactions: insertOrReplace,

    async removeTransactionsOfTask(taskId) {
      const removedAt = clock.now().toISOString();
      await database.run(
        `UPDATE transactions SET deleted_at = ?, updated_at = ?
          WHERE task_id = ? AND deleted_at IS NULL`,
        [removedAt, removedAt, taskId],
      );
    },

    async removeTransaction(transactionId) {
      const removedAt = clock.now().toISOString();
      await database.run("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [
        removedAt,
        removedAt,
        transactionId,
      ]);
    },

    async getOpeningBalanceInCents() {
      const rows = await database.queryAll<unknown>(
        "SELECT opening_balance_in_cents FROM account_settings WHERE id = 1",
      );
      const [row] = rows;
      return row === undefined ? null : openingBalanceRowSchema.parse(row).opening_balance_in_cents;
    },

    async saveOpeningBalanceInCents(amountInCents) {
      await database.run(
        `INSERT INTO account_settings (id, opening_balance_in_cents, updated_at)
         VALUES (1, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           opening_balance_in_cents = excluded.opening_balance_in_cents,
           updated_at = excluded.updated_at`,
        [amountInCents, clock.now().toISOString()],
      );
    },
  };
}

// ---------------------------------------------------------------- fake para testes

export type FakeTransactionsSeed = {
  envelopes?: Envelope[];
  transactions?: Transaction[];
  openingBalanceInCents?: number | null;
};

export function createFakeTransactionsRepository(
  seed: FakeTransactionsSeed = {},
): TransactionsRepository {
  const envelopes = seed.envelopes ?? [];
  const transactionsById = new Map(
    (seed.transactions ?? []).map((transaction) => [transaction.id, transaction]),
  );
  let openingBalanceInCents = seed.openingBalanceInCents ?? null;

  return {
    async listEnvelopes() {
      return [...envelopes];
    },
    async listTransactions() {
      return [...transactionsById.values()];
    },
    async saveTransaction(transaction) {
      transactionsById.set(transaction.id, transaction);
    },
    async saveTransactions(transactions) {
      for (const transaction of transactions) transactionsById.set(transaction.id, transaction);
    },
    async removeTransaction(transactionId) {
      transactionsById.delete(transactionId);
    },
    async removeTransactionsOfTask(taskId) {
      for (const transaction of [...transactionsById.values()]) {
        if (transaction.taskId === taskId) transactionsById.delete(transaction.id);
      }
    },
    async getOpeningBalanceInCents() {
      return openingBalanceInCents;
    },
    async saveOpeningBalanceInCents(amountInCents) {
      openingBalanceInCents = amountInCents;
    },
  };
}
