import type { Database } from "../infra/database/database.ts";

export type GoogleConnection = {
  pendingState: string | null;
  stateExpiresAt: Date | null;
  refreshToken: string | null;
  syncToken: string | null;
  syncedAt: Date | null;
  /** Até quando a caixa de entrada foi olhada. */
  mailCheckedAt: Date | null;
  needsReconnect: boolean;
};

export const NO_CONNECTION: GoogleConnection = {
  pendingState: null,
  stateExpiresAt: null,
  refreshToken: null,
  syncToken: null,
  syncedAt: null,
  mailCheckedAt: null,
  needsReconnect: false,
};

export type GoogleConnectionRepository = {
  find(): Promise<GoogleConnection>;
  save(connection: GoogleConnection): Promise<void>;
};

type Row = {
  pending_state: string | null;
  state_expires_at: Date | null;
  refresh_token: string | null;
  sync_token: string | null;
  synced_at: Date | null;
  mail_checked_at: Date | null;
  needs_reconnect: boolean;
};

export class PostgresGoogleConnectionRepository implements GoogleConnectionRepository {
  private readonly database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  async find(): Promise<GoogleConnection> {
    const [row] = await this.database<Row[]>`
      SELECT pending_state, state_expires_at, refresh_token, sync_token, synced_at, mail_checked_at, needs_reconnect
        FROM google_connection
    `;
    if (row === undefined) return NO_CONNECTION;
    return {
      pendingState: row.pending_state,
      stateExpiresAt: row.state_expires_at,
      refreshToken: row.refresh_token,
      syncToken: row.sync_token,
      syncedAt: row.synced_at,
      mailCheckedAt: row.mail_checked_at,
      needsReconnect: row.needs_reconnect,
    };
  }

  async save(connection: GoogleConnection): Promise<void> {
    const row = {
      id: true,
      pending_state: connection.pendingState,
      state_expires_at: connection.stateExpiresAt,
      refresh_token: connection.refreshToken,
      sync_token: connection.syncToken,
      synced_at: connection.syncedAt,
      mail_checked_at: connection.mailCheckedAt,
      needs_reconnect: connection.needsReconnect,
    };
    await this.database`
      INSERT INTO google_connection ${this.database(row)}
      ON CONFLICT (id) DO UPDATE SET ${this.database(row)}
    `;
  }
}

export class InMemoryGoogleConnectionRepository implements GoogleConnectionRepository {
  private connection = NO_CONNECTION;

  async find(): Promise<GoogleConnection> {
    return this.connection;
  }

  async save(connection: GoogleConnection): Promise<void> {
    this.connection = connection;
  }
}
