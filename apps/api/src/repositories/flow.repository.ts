import type { ActiveFlows, Flow } from "trama-engine";
import type { Database, JsonValue } from "../infra/database/database.ts";
import type { FlowMapper } from "../mappers/flow.mapper.ts";
import type { FlowModel } from "../models/flow.model.ts";

export type FlowRepository = ActiveFlows & {
  /** Na ordem em que foram criados. */
  list(): Promise<Flow[]>;
  findById(flowId: string): Promise<Flow | null>;
  /** Um id que já existe, mesmo de um excluído, fica como está. */
  add(flow: Flow): Promise<void>;
  save(flow: Flow): Promise<void>;
  /** Exclusão lógica. */
  remove(flowId: string): Promise<void>;
};

export class PostgresFlowRepository implements FlowRepository {
  private readonly database: Database;
  private readonly mapper: FlowMapper;

  constructor(database: Database, mapper: FlowMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async list(): Promise<Flow[]> {
    const rows = await this.database<FlowModel[]>`
      SELECT id, name, diagram, active_since
        FROM flows
       WHERE deleted_at IS NULL
       ORDER BY created_at, id
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async listActive(): Promise<Flow[]> {
    return (await this.list()).filter((flow) => flow.activeSince !== null);
  }

  async findById(flowId: string): Promise<Flow | null> {
    const [row] = await this.database<FlowModel[]>`
      SELECT id, name, diagram, active_since
        FROM flows
       WHERE id = ${flowId} AND deleted_at IS NULL
    `;
    return row === undefined ? null : this.mapper.fromDatabase(row);
  }

  async add(flow: Flow): Promise<void> {
    const row = this.mapper.toDatabase(flow);
    await this.database`
      INSERT INTO flows (id, name, diagram, active_since)
      VALUES (${row.id}, ${row.name}, ${this.json(row.diagram)}, ${row.active_since})
      ON CONFLICT (id) DO NOTHING
    `;
  }

  async save(flow: Flow): Promise<void> {
    const row = this.mapper.toDatabase(flow);
    await this.database`
      UPDATE flows
         SET name = ${row.name},
             diagram = ${this.json(row.diagram)},
             active_since = ${row.active_since},
             updated_at = now()
       WHERE id = ${row.id} AND deleted_at IS NULL
    `;
  }

  async remove(flowId: string): Promise<void> {
    await this.database`
      UPDATE flows
         SET deleted_at = now(), updated_at = now()
       WHERE id = ${flowId} AND deleted_at IS NULL
    `;
  }

  private json(value: unknown) {
    return this.database.json(value as JsonValue);
  }
}

export class InMemoryFlowRepository implements FlowRepository {
  private readonly flowsById = new Map<string, Flow>();
  private readonly removedIds = new Set<string>();

  async list(): Promise<Flow[]> {
    return [...this.flowsById.values()].filter(({ id }) => !this.removedIds.has(id));
  }

  async listActive(): Promise<Flow[]> {
    return (await this.list()).filter((flow) => flow.activeSince !== null);
  }

  async findById(flowId: string): Promise<Flow | null> {
    return (await this.list()).find((flow) => flow.id === flowId) ?? null;
  }

  async add(flow: Flow): Promise<void> {
    if (!this.flowsById.has(flow.id)) this.flowsById.set(flow.id, flow);
  }

  async save(flow: Flow): Promise<void> {
    if ((await this.findById(flow.id)) !== null) this.flowsById.set(flow.id, flow);
  }

  async remove(flowId: string): Promise<void> {
    this.removedIds.add(flowId);
  }
}
