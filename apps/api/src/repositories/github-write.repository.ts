import type { Database } from "../infra/database/database.ts";

export type GitHubWrite = {
  stepId: string;
  repository: string;
  number: number;
  kind: "create" | "comment" | "close";
  link: string;
  closedAt: Date | null;
};

export type GitHubWriteRepository = {
  findByStep(stepId: string): Promise<GitHubWrite | null>;
  findByIssue(repository: string, number: number): Promise<GitHubWrite[]>;
  save(write: GitHubWrite): Promise<void>;
};

type Row = {
  step_id: string;
  repository: string;
  issue_number: number;
  kind: GitHubWrite["kind"];
  link: string;
  closed_at: Date | null;
};

const fromRow = (row: Row): GitHubWrite => ({
  stepId: row.step_id,
  repository: row.repository,
  number: row.issue_number,
  kind: row.kind,
  link: row.link,
  closedAt: row.closed_at,
});

export class PostgresGitHubWriteRepository implements GitHubWriteRepository {
  private readonly database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  async findByStep(stepId: string): Promise<GitHubWrite | null> {
    const [row] = await this.database<Row[]>`
      SELECT step_id, repository, issue_number, kind, link, closed_at
        FROM github_writes
       WHERE step_id = ${stepId}
    `;
    return row === undefined ? null : fromRow(row);
  }

  async findByIssue(repository: string, number: number): Promise<GitHubWrite[]> {
    const rows = await this.database<Row[]>`
      SELECT step_id, repository, issue_number, kind, link, closed_at
        FROM github_writes
       WHERE repository = ${repository} AND issue_number = ${number}
    `;
    return rows.map(fromRow);
  }

  async save(write: GitHubWrite): Promise<void> {
    const row = {
      step_id: write.stepId,
      repository: write.repository,
      issue_number: write.number,
      kind: write.kind,
      link: write.link,
      closed_at: write.closedAt,
    };
    await this.database`
      INSERT INTO github_writes ${this.database(row)}
      ON CONFLICT (step_id) DO NOTHING
    `;
  }
}

export class InMemoryGitHubWriteRepository implements GitHubWriteRepository {
  private readonly writes = new Map<string, GitHubWrite>();

  async findByStep(stepId: string): Promise<GitHubWrite | null> {
    return this.writes.get(stepId) ?? null;
  }

  async findByIssue(repository: string, number: number): Promise<GitHubWrite[]> {
    return [...this.writes.values()].filter(
      (write) => write.repository === repository && write.number === number,
    );
  }

  async save(write: GitHubWrite): Promise<void> {
    if (!this.writes.has(write.stepId)) this.writes.set(write.stepId, write);
  }
}
