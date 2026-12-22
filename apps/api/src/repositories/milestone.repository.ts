import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { Database } from "../infra/database/database.ts";
import type { MilestoneMapper } from "../mappers/milestone.mapper.ts";
import type { MilestoneModel } from "../models/milestone.model.ts";

export type MilestoneRepository = {
  /** Todos, na ordem em que foram criados. */
  list(): Promise<Milestone[]>;
  findById(milestoneId: string): Promise<Milestone | null>;
  /** Um id que já existe, mesmo de um excluído, fica como está. */
  add(milestone: Milestone): Promise<void>;
  save(milestone: Milestone): Promise<void>;
  /** Exclusão lógica. */
  remove(milestoneId: string): Promise<void>;
};

export class PostgresMilestoneRepository implements MilestoneRepository {
  private readonly database: Database;
  private readonly mapper: MilestoneMapper;

  constructor(database: Database, mapper: MilestoneMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async list(): Promise<Milestone[]> {
    const rows = await this.database<MilestoneModel[]>`
      SELECT id, title, due_date, closed_date
        FROM milestones
       WHERE deleted_at IS NULL
       ORDER BY created_at, id
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async findById(milestoneId: string): Promise<Milestone | null> {
    const [row] = await this.database<MilestoneModel[]>`
      SELECT id, title, due_date, closed_date
        FROM milestones
       WHERE id = ${milestoneId} AND deleted_at IS NULL
    `;
    return row === undefined ? null : this.mapper.fromDatabase(row);
  }

  async add(milestone: Milestone): Promise<void> {
    const row = this.mapper.toDatabase(milestone);
    await this.database`
      INSERT INTO milestones (id, title, due_date, closed_date)
      VALUES (${row.id}, ${row.title}, ${row.due_date}, ${row.closed_date})
      ON CONFLICT (id) DO NOTHING
    `;
  }

  async save(milestone: Milestone): Promise<void> {
    const row = this.mapper.toDatabase(milestone);
    await this.database`
      UPDATE milestones
         SET title = ${row.title}, due_date = ${row.due_date}, closed_date = ${row.closed_date},
             updated_at = now()
       WHERE id = ${row.id} AND deleted_at IS NULL
    `;
  }

  async remove(milestoneId: string): Promise<void> {
    await this.database`
      UPDATE milestones
         SET deleted_at = now(), updated_at = now()
       WHERE id = ${milestoneId} AND deleted_at IS NULL
    `;
  }
}

export class InMemoryMilestoneRepository implements MilestoneRepository {
  private readonly milestonesById = new Map<string, Milestone>();
  private readonly removedIds = new Set<string>();

  async list(): Promise<Milestone[]> {
    return [...this.milestonesById.values()].filter(({ id }) => !this.removedIds.has(id));
  }

  async findById(milestoneId: string): Promise<Milestone | null> {
    return (await this.list()).find((milestone) => milestone.id === milestoneId) ?? null;
  }

  async add(milestone: Milestone): Promise<void> {
    if (!this.milestonesById.has(milestone.id)) this.milestonesById.set(milestone.id, milestone);
  }

  async save(milestone: Milestone): Promise<void> {
    if (this.milestonesById.has(milestone.id)) this.milestonesById.set(milestone.id, milestone);
  }

  async remove(milestoneId: string): Promise<void> {
    this.removedIds.add(milestoneId);
  }
}
