import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { type Envelope, envelopeRowSchema } from "../schemas/envelope.schema";

/** A ponte entre o app e os envelopes guardados. */
export type EnvelopeRepository = {
  list(): Promise<Envelope[]>;
};

export class SqliteEnvelopeRepository implements EnvelopeRepository {
  private readonly database: SqlDatabase;

  constructor(database: SqlDatabase = appDatabase) {
    this.database = database;
  }

  async list(): Promise<Envelope[]> {
    const rows = await this.database.queryAll<unknown>(
      `SELECT id, name, budget_in_cents, is_fixed
         FROM envelopes WHERE deleted_at IS NULL ORDER BY rowid`,
    );
    return rows.map((row) => envelopeRowSchema.parse(row));
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryEnvelopeRepository implements EnvelopeRepository {
  private readonly envelopes: readonly Envelope[];

  constructor(seed: readonly Envelope[] = []) {
    this.envelopes = seed;
  }

  async list(): Promise<Envelope[]> {
    return [...this.envelopes];
  }
}
