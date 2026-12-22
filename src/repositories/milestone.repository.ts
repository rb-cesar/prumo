import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import { type Milestone, milestoneRowSchema } from "../schemas/milestone.schema";

/** A ponte entre o app e os milestones guardados. */
export type MilestoneRepository = {
  list(): Promise<Milestone[]>;
  save(milestone: Milestone): Promise<void>;
  /** Apaga marcando `deletedAt`, para a exclusão poder viajar numa sincronização futura. */
  remove(milestoneId: string): Promise<void>;
};

export class SqliteMilestoneRepository implements MilestoneRepository {
  private readonly database: SqlDatabase;
  private readonly clock: Clock;

  constructor(database: SqlDatabase = appDatabase, clock: Clock = new SystemClock()) {
    this.database = database;
    this.clock = clock;
  }

  async list(): Promise<Milestone[]> {
    const rows = await this.database.queryAll<unknown>(
      `SELECT id, title, due_date, closed_date
         FROM milestones WHERE deleted_at IS NULL ORDER BY rowid`,
    );
    return rows.map((row) => milestoneRowSchema.parse(row));
  }

  async save(milestone: Milestone): Promise<void> {
    await this.database.run(
      `INSERT INTO milestones (id, title, due_date, closed_date, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, NULL)
       ON CONFLICT (id) DO UPDATE SET
         title = excluded.title, due_date = excluded.due_date, closed_date = excluded.closed_date,
         updated_at = excluded.updated_at, deleted_at = NULL`,
      [
        milestone.id,
        milestone.title,
        milestone.dueDate,
        milestone.closedDate,
        this.clock.now().toISOString(),
      ],
    );
  }

  async remove(milestoneId: string): Promise<void> {
    const removedAt = this.clock.now().toISOString();
    await this.database.run("UPDATE milestones SET deleted_at = ?, updated_at = ? WHERE id = ?", [
      removedAt,
      removedAt,
      milestoneId,
    ]);
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryMilestoneRepository implements MilestoneRepository {
  private readonly milestonesById: Map<string, Milestone>;

  constructor(seed: readonly Milestone[] = []) {
    this.milestonesById = new Map(seed.map((milestone) => [milestone.id, milestone]));
  }

  async list(): Promise<Milestone[]> {
    return [...this.milestonesById.values()];
  }

  async save(milestone: Milestone): Promise<void> {
    this.milestonesById.set(milestone.id, milestone);
  }

  async remove(milestoneId: string): Promise<void> {
    this.milestonesById.delete(milestoneId);
  }
}
