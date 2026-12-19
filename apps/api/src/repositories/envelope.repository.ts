import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { Database } from "../infra/database/database.ts";
import type { EnvelopeMapper } from "../mappers/envelope.mapper.ts";
import type { EnvelopeModel } from "../models/envelope.model.ts";

/** A ponte com os envelopes guardados. */
export type EnvelopeRepository = {
  /** Na ordem em que aparecem na tela. */
  list(): Promise<Envelope[]>;
};

export class PostgresEnvelopeRepository implements EnvelopeRepository {
  private readonly database: Database;
  private readonly mapper: EnvelopeMapper;

  constructor(database: Database, mapper: EnvelopeMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async list(): Promise<Envelope[]> {
    const rows = await this.database<EnvelopeModel[]>`
      SELECT id, name, budget_in_cents, is_fixed
        FROM envelopes
       WHERE deleted_at IS NULL
       ORDER BY position
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryEnvelopeRepository implements EnvelopeRepository {
  private readonly envelopes: readonly Envelope[];

  constructor(envelopes: readonly Envelope[]) {
    this.envelopes = envelopes;
  }

  async list(): Promise<Envelope[]> {
    return [...this.envelopes];
  }
}
