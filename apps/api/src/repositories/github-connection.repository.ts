import type { Database } from "../infra/database/database.ts";

export type GitHubConnection = {
  token: string | null;
  cursors: string | null;
  needsReconnect: boolean;
};

export const NO_GITHUB_CONNECTION: GitHubConnection = {
  token: null,
  cursors: null,
  needsReconnect: false,
};

export type GitHubConnectionRepository = {
  find(): Promise<GitHubConnection>;
  save(connection: GitHubConnection): Promise<void>;
};

type Row = { token: string | null; cursors: string | null; needs_reconnect: boolean };

export class PostgresGitHubConnectionRepository implements GitHubConnectionRepository {
  private readonly database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  async find(): Promise<GitHubConnection> {
    const [row] = await this.database<Row[]>`
      SELECT token, cursors, needs_reconnect FROM github_connection
    `;
    if (row === undefined) return NO_GITHUB_CONNECTION;
    return { token: row.token, cursors: row.cursors, needsReconnect: row.needs_reconnect };
  }

  async save({ token, cursors, needsReconnect }: GitHubConnection): Promise<void> {
    const row = { id: true, token, cursors, needs_reconnect: needsReconnect };
    await this.database`
      INSERT INTO github_connection ${this.database(row)}
      ON CONFLICT (id) DO UPDATE SET ${this.database(row)}
    `;
  }
}

export class InMemoryGitHubConnectionRepository implements GitHubConnectionRepository {
  private connection = NO_GITHUB_CONNECTION;

  async find(): Promise<GitHubConnection> {
    return this.connection;
  }

  async save(connection: GitHubConnection): Promise<void> {
    this.connection = connection;
  }
}
