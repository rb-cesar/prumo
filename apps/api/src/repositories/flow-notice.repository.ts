import type { FlowNotice } from "@prumo/shared/schemas/flow.schema";
import type { Database } from "../infra/database/database.ts";
import type { FlowNoticeMapper } from "../mappers/flow-notice.mapper.ts";
import type { FlowNoticeModel } from "../models/flow-notice.model.ts";

export type FlowNoticeRepository = {
  /** Um id que já existe fica como está. */
  add(notice: FlowNotice): Promise<void>;
  /** Os que o celular ainda não recebeu, do mais antigo para o mais novo. */
  listUndelivered(): Promise<FlowNotice[]>;
  markDelivered(noticeIds: readonly string[]): Promise<void>;
};

export class PostgresFlowNoticeRepository implements FlowNoticeRepository {
  private readonly database: Database;
  private readonly mapper: FlowNoticeMapper;

  constructor(database: Database, mapper: FlowNoticeMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async add(notice: FlowNotice): Promise<void> {
    const row = this.mapper.toDatabase(notice);
    await this.database`
      INSERT INTO flow_notices (id, text, show_at)
      VALUES (${row.id}, ${row.text}, ${row.show_at})
      ON CONFLICT (id) DO NOTHING
    `;
  }

  async listUndelivered(): Promise<FlowNotice[]> {
    const rows = await this.database<FlowNoticeModel[]>`
      SELECT id, text, show_at
        FROM flow_notices
       WHERE delivered_at IS NULL
       ORDER BY created_at, id
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async markDelivered(noticeIds: readonly string[]): Promise<void> {
    if (noticeIds.length === 0) return;
    await this.database`
      UPDATE flow_notices
         SET delivered_at = now()
       WHERE id IN ${this.database([...noticeIds])} AND delivered_at IS NULL
    `;
  }
}

export class InMemoryFlowNoticeRepository implements FlowNoticeRepository {
  private readonly noticesById = new Map<string, FlowNotice>();
  private readonly deliveredIds = new Set<string>();

  async add(notice: FlowNotice): Promise<void> {
    if (!this.noticesById.has(notice.id)) this.noticesById.set(notice.id, notice);
  }

  async listUndelivered(): Promise<FlowNotice[]> {
    return [...this.noticesById.values()].filter(({ id }) => !this.deliveredIds.has(id));
  }

  async markDelivered(noticeIds: readonly string[]): Promise<void> {
    for (const id of noticeIds) this.deliveredIds.add(id);
  }
}
