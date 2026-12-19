import type { Database } from "../infra/database/database.ts";
import {
  type AccountSettingsModel,
  accountSettingsModel,
} from "../models/account-settings.model.ts";

/** A ponte com o saldo inicial guardado. */
export type OpeningBalanceRepository = {
  /** Em centavos; `null` enquanto a pessoa ainda não informou. */
  get(): Promise<number | null>;
  save(amountInCents: number): Promise<void>;
};

export class PostgresOpeningBalanceRepository implements OpeningBalanceRepository {
  private readonly database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  async get(): Promise<number | null> {
    const [row] = await this.database<AccountSettingsModel[]>`
      SELECT opening_balance_in_cents FROM account_settings WHERE id = 1
    `;
    return row === undefined ? null : accountSettingsModel.parse(row).opening_balance_in_cents;
  }

  async save(amountInCents: number): Promise<void> {
    await this.database`
      INSERT INTO account_settings (id, opening_balance_in_cents)
      VALUES (1, ${amountInCents})
      ON CONFLICT (id) DO UPDATE SET
        opening_balance_in_cents = excluded.opening_balance_in_cents,
        updated_at = now()
    `;
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryOpeningBalanceRepository implements OpeningBalanceRepository {
  private amountInCents: number | null = null;

  async get(): Promise<number | null> {
    return this.amountInCents;
  }

  async save(amountInCents: number): Promise<void> {
    this.amountInCents = amountInCents;
  }
}
