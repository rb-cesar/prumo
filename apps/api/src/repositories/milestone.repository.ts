import type { NewEvent } from "@prumo/event-log";
import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { Database } from "../infra/database/database.ts";
import type { MilestoneMapper } from "../mappers/milestone.mapper.ts";
import type { MilestoneModel } from "../models/milestone.model.ts";
import { InMemoryEventRepository, type PostgresEventRepository } from "./event.repository.ts";

export type MilestoneRepository = {
  /** Todos, na ordem em que foram criados. */
  list(): Promise<Milestone[]>;
  findById(milestoneId: string): Promise<Milestone | null>;
  /** Um id que já existe, mesmo de um excluído, fica como está. */
  add(milestone: Milestone, events: readonly NewEvent[]): Promise<void>;
  save(milestone: Milestone, events: readonly NewEvent[]): Promise<void>;
  /** Exclusão lógica. */
  remove(milestoneId: string, events: readonly NewEvent[]): Promise<void>;
};

export class PostgresMilestoneRepository implements MilestoneRepository {
  private readonly database: Database;
  private readonly mapper: MilestoneMapper;

  private readonly eventRepository: PostgresEventRepository;

  constructor(
    database: Database,
    mapper: MilestoneMapper,
    eventRepository: PostgresEventRepository,
  ) {
    this.database = database;
    this.mapper = mapper;
    this.eventRepository = eventRepository;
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

  async add(milestone: Milestone, events: readonly NewEvent[]): Promise<void> {
    const row = this.mapper.toDatabase(milestone);
    await this.database.begin(async (transaction) => {
      const added = await transaction`
        INSERT INTO milestones (id, title, due_date, closed_date)
        VALUES (${row.id}, ${row.title}, ${row.due_date}, ${row.closed_date})
        ON CONFLICT (id) DO NOTHING
        RETURNING id
      `;
      if (added.length > 0) await this.eventRepository.append(events, transaction);
    });
  }

  async save(milestone: Milestone, events: readonly NewEvent[]): Promise<void> {
    const row = this.mapper.toDatabase(milestone);
    await this.database.begin(async (transaction) => {
      const saved = await transaction`
        UPDATE milestones
           SET title = ${row.title}, due_date = ${row.due_date}, closed_date = ${row.closed_date},
               updated_at = now()
         WHERE id = ${row.id} AND deleted_at IS NULL
        RETURNING id
      `;
      if (saved.length > 0) await this.eventRepository.append(events, transaction);
    });
  }

  async remove(milestoneId: string, events: readonly NewEvent[]): Promise<void> {
    await this.database.begin(async (transaction) => {
      const removed = await transaction`
        UPDATE milestones
           SET deleted_at = now(), updated_at = now()
         WHERE id = ${milestoneId} AND deleted_at IS NULL
        RETURNING id
      `;
      if (removed.length > 0) await this.eventRepository.append(events, transaction);
    });
  }
}

export class InMemoryMilestoneRepository implements MilestoneRepository {
  private readonly milestonesById = new Map<string, Milestone>();
  private readonly removedIds = new Set<string>();
  private readonly eventRepository: InMemoryEventRepository;

  constructor(eventRepository = new InMemoryEventRepository()) {
    this.eventRepository = eventRepository;
  }

  async list(): Promise<Milestone[]> {
    return [...this.milestonesById.values()].filter(({ id }) => !this.removedIds.has(id));
  }

  async findById(milestoneId: string): Promise<Milestone | null> {
    return (await this.list()).find((milestone) => milestone.id === milestoneId) ?? null;
  }

  async add(milestone: Milestone, events: readonly NewEvent[]): Promise<void> {
    if (this.milestonesById.has(milestone.id)) return;
    this.milestonesById.set(milestone.id, milestone);
    await this.eventRepository.append(events);
  }

  async save(milestone: Milestone, events: readonly NewEvent[]): Promise<void> {
    if ((await this.findById(milestone.id)) === null) return;
    this.milestonesById.set(milestone.id, milestone);
    await this.eventRepository.append(events);
  }

  async remove(milestoneId: string, events: readonly NewEvent[]): Promise<void> {
    if ((await this.findById(milestoneId)) === null) return;
    this.removedIds.add(milestoneId);
    await this.eventRepository.append(events);
  }
}
