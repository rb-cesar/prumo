import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import { openingBalanceRowSchema } from "../schemas/opening-balance.schema";

/** A ponte entre o app e o saldo inicial guardado. */
export type OpeningBalanceRepository = {
  /** Em centavos; `null` enquanto a pessoa ainda não informou. */
  get(): Promise<number | null>;
  save(amountInCents: number): Promise<void>;
};

export class SqliteOpeningBalanceRepository implements OpeningBalanceRepository {
  private readonly database: SqlDatabase;
  private readonly clock: Clock;

  constructor(database: SqlDatabase = appDatabase, clock: Clock = new SystemClock()) {
    this.database = database;
    this.clock = clock;
  }

  async get(): Promise<number | null> {
    const [row] = await this.database.queryAll<unknown>(
      "SELECT opening_balance_in_cents FROM account_settings WHERE id = 1",
    );
    return row === undefined ? null : openingBalanceRowSchema.parse(row).opening_balance_in_cents;
  }

  async save(amountInCents: number): Promise<void> {
    await this.database.run(
      `INSERT INTO account_settings (id, opening_balance_in_cents, updated_at)
       VALUES (1, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         opening_balance_in_cents = excluded.opening_balance_in_cents,
         updated_at = excluded.updated_at`,
      [amountInCents, this.clock.now().toISOString()],
    );
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryOpeningBalanceRepository implements OpeningBalanceRepository {
  private amountInCents: number | null;

  constructor(amountInCents: number | null = null) {
    this.amountInCents = amountInCents;
  }

  async get(): Promise<number | null> {
    return this.amountInCents;
  }

  async save(amountInCents: number): Promise<void> {
    this.amountInCents = amountInCents;
  }
}
