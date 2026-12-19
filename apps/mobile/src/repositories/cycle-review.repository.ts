import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import { type CycleReview, cycleReviewRowSchema } from "../schemas/cycle-review.schema";

/** A ponte entre o app e as revisões dos ciclos. */
export type CycleReviewRepository = {
  list(): Promise<CycleReview[]>;
  save(review: CycleReview): Promise<void>;
};

export class SqliteCycleReviewRepository implements CycleReviewRepository {
  private readonly database: SqlDatabase;
  private readonly clock: Clock;

  constructor(database: SqlDatabase = appDatabase, clock: Clock = new SystemClock()) {
    this.database = database;
    this.clock = clock;
  }

  async list(): Promise<CycleReview[]> {
    const rows = await this.database.queryAll<unknown>(
      `SELECT cycle_start, worked, hindered, change_next, saved_on
         FROM cycle_reviews WHERE deleted_at IS NULL ORDER BY cycle_start`,
    );
    return rows.map((row) => cycleReviewRowSchema.parse(row));
  }

  async save(review: CycleReview): Promise<void> {
    await this.database.run(
      `INSERT INTO cycle_reviews (cycle_start, worked, hindered, change_next, saved_on,
                                  updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT (cycle_start) DO UPDATE SET
         worked = excluded.worked, hindered = excluded.hindered,
         change_next = excluded.change_next, saved_on = excluded.saved_on,
         updated_at = excluded.updated_at, deleted_at = NULL`,
      [
        review.cycleStart,
        review.worked,
        review.hindered,
        review.changeNext,
        review.savedOn,
        this.clock.now().toISOString(),
      ],
    );
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryCycleReviewRepository implements CycleReviewRepository {
  private readonly reviewsByStart: Map<string, CycleReview>;

  constructor(seed: readonly CycleReview[] = []) {
    this.reviewsByStart = new Map(seed.map((review) => [review.cycleStart, review]));
  }

  async list(): Promise<CycleReview[]> {
    return [...this.reviewsByStart.values()];
  }

  async save(review: CycleReview): Promise<void> {
    this.reviewsByStart.set(review.cycleStart, review);
  }
}
