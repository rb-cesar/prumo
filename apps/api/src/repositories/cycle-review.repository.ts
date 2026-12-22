import type { CycleReview } from "@prumo/shared/schemas/cycle.schema";
import type { Database } from "../infra/database/database.ts";
import type { CycleReviewMapper } from "../mappers/cycle-review.mapper.ts";
import type { CycleReviewModel } from "../models/cycle-review.model.ts";

/** A ponte com as revisões dos ciclos. */
export type CycleReviewRepository = {
  /** Do ciclo mais antigo ao mais novo. */
  list(): Promise<CycleReview[]>;
  /** Uma por ciclo: salvar de novo substitui. */
  save(review: CycleReview): Promise<void>;
};

export class PostgresCycleReviewRepository implements CycleReviewRepository {
  private readonly database: Database;
  private readonly mapper: CycleReviewMapper;

  constructor(database: Database, mapper: CycleReviewMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async list(): Promise<CycleReview[]> {
    const rows = await this.database<CycleReviewModel[]>`
      SELECT cycle_start, worked, hindered, change_next, saved_on
        FROM cycle_reviews
       WHERE deleted_at IS NULL
       ORDER BY cycle_start
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async save(review: CycleReview): Promise<void> {
    const row = this.mapper.toDatabase(review);
    await this.database`
      INSERT INTO cycle_reviews (cycle_start, worked, hindered, change_next, saved_on)
      VALUES (${row.cycle_start}, ${row.worked}, ${row.hindered}, ${row.change_next},
              ${row.saved_on})
      ON CONFLICT (cycle_start) DO UPDATE SET
        worked = excluded.worked,
        hindered = excluded.hindered,
        change_next = excluded.change_next,
        saved_on = excluded.saved_on,
        updated_at = now()
    `;
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryCycleReviewRepository implements CycleReviewRepository {
  private readonly reviewsByStart = new Map<string, CycleReview>();

  async list(): Promise<CycleReview[]> {
    return [...this.reviewsByStart.values()].sort((first, second) =>
      first.cycleStart.localeCompare(second.cycleStart),
    );
  }

  async save(review: CycleReview): Promise<void> {
    this.reviewsByStart.set(review.cycleStart, review);
  }
}
