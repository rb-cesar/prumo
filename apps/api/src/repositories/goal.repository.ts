import type { Goal } from "@prumo/shared/schemas/goal.schema";
import type { Database } from "../infra/database/database.ts";
import type { GoalMapper } from "../mappers/goal.mapper.ts";
import type { GoalModel } from "../models/goal.model.ts";

/** A ponte com as metas guardadas. Não devolve as excluídas. */
export type GoalRepository = {
  /** Sem ordem certa: quem mostra é que ordena. */
  list(): Promise<Goal[]>;
  findById(goalId: string): Promise<Goal | null>;
  save(goal: Goal): Promise<void>;
  /** Só marca como excluída: os aportes dela continuam nos lançamentos (BR-M07). */
  remove(goalId: string): Promise<void>;
};

export class PostgresGoalRepository implements GoalRepository {
  private readonly database: Database;
  private readonly mapper: GoalMapper;

  constructor(database: Database, mapper: GoalMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async list(): Promise<Goal[]> {
    const rows = await this.database<GoalModel[]>`
      SELECT id, title, target_in_cents, initial_saved_in_cents, due_date
        FROM goals
       WHERE deleted_at IS NULL
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async findById(goalId: string): Promise<Goal | null> {
    const [row] = await this.database<GoalModel[]>`
      SELECT id, title, target_in_cents, initial_saved_in_cents, due_date
        FROM goals
       WHERE id = ${goalId} AND deleted_at IS NULL
    `;
    return row === undefined ? null : this.mapper.fromDatabase(row);
  }

  async save(goal: Goal): Promise<void> {
    const row = this.mapper.toDatabase(goal);
    await this.database`
      INSERT INTO goals (id, title, target_in_cents, initial_saved_in_cents, due_date)
      VALUES (${row.id}, ${row.title}, ${row.target_in_cents}, ${row.initial_saved_in_cents},
              ${row.due_date})
      ON CONFLICT (id) DO UPDATE SET
        title = excluded.title,
        target_in_cents = excluded.target_in_cents,
        initial_saved_in_cents = excluded.initial_saved_in_cents,
        due_date = excluded.due_date,
        updated_at = now()
    `;
  }

  async remove(goalId: string): Promise<void> {
    await this.database`
      UPDATE goals SET deleted_at = now(), updated_at = now()
       WHERE id = ${goalId} AND deleted_at IS NULL
    `;
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryGoalRepository implements GoalRepository {
  private readonly goalsById = new Map<string, Goal>();
  private readonly removedIds = new Set<string>();

  async list(): Promise<Goal[]> {
    return [...this.goalsById.values()].filter((goal) => !this.removedIds.has(goal.id));
  }

  async findById(goalId: string): Promise<Goal | null> {
    return (await this.list()).find((goal) => goal.id === goalId) ?? null;
  }

  async save(goal: Goal): Promise<void> {
    this.goalsById.set(goal.id, goal);
  }

  async remove(goalId: string): Promise<void> {
    this.removedIds.add(goalId);
  }
}
