import type { ActiveFlows, Flow } from "trama-engine";
import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import { flowRowSchema } from "../schemas/flow.schema";

/** A ponte entre o app e os fluxos guardados. */
export type FlowRepository = ActiveFlows & {
  /** Na ordem em que foram criados. */
  list(): Promise<Flow[]>;
  find(flowId: string): Promise<Flow | null>;
  save(flow: Flow): Promise<void>;
  remove(flowId: string): Promise<void>;
};

const SELECT_FLOWS = "SELECT id, name, diagram, active_since FROM flows WHERE deleted_at IS NULL";

export class SqliteFlowRepository implements FlowRepository {
  private readonly database: SqlDatabase;
  private readonly clock: Clock;

  constructor(database: SqlDatabase = appDatabase, clock: Clock = new SystemClock()) {
    this.database = database;
    this.clock = clock;
  }

  list(): Promise<Flow[]> {
    return this.query(`${SELECT_FLOWS} ORDER BY rowid`);
  }

  listActive(): Promise<Flow[]> {
    return this.query(`${SELECT_FLOWS} AND active_since IS NOT NULL ORDER BY rowid`);
  }

  async find(flowId: string): Promise<Flow | null> {
    const [flow] = await this.query(`${SELECT_FLOWS} AND id = ?`, [flowId]);
    return flow ?? null;
  }

  async save(flow: Flow): Promise<void> {
    await this.database.run(
      `INSERT INTO flows (id, name, diagram, active_since, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, NULL)
       ON CONFLICT (id) DO UPDATE SET
         name = excluded.name, diagram = excluded.diagram, active_since = excluded.active_since,
         updated_at = excluded.updated_at`,
      [
        flow.id,
        flow.name,
        JSON.stringify(flow.diagram),
        flow.activeSince,
        this.clock.now().toISOString(),
      ],
    );
  }

  async remove(flowId: string): Promise<void> {
    const removedAt = this.clock.now().toISOString();
    await this.database.run("UPDATE flows SET deleted_at = ?, updated_at = ? WHERE id = ?", [
      removedAt,
      removedAt,
      flowId,
    ]);
  }

  private async query(sql: string, parameters: string[] = []): Promise<Flow[]> {
    const rows = await this.database.queryAll<unknown>(sql, parameters);
    return rows.map((row) => flowRowSchema.parse(row));
  }
}
