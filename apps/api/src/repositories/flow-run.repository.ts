import type { FlowRun, FlowRunStatus, FlowStep, RunStore } from "trama-engine";
import { MemoryRunStore } from "trama-engine/testing";
import type { Database, JsonValue } from "../infra/database/database.ts";
import type { FlowRunMapper } from "../mappers/flow-run.mapper.ts";
import type { FlowStepMapper } from "../mappers/flow-step.mapper.ts";
import type { FlowRunModel } from "../models/flow-run.model.ts";
import type { FlowStepModel } from "../models/flow-step.model.ts";

/** O que o motor pede e o que o histórico lê. */
export type FlowRunRepository = RunStore & {
  /** As execuções mais novas primeiro. */
  listRecent(limit: number): Promise<FlowRun[]>;
  /** As que esperam o ok da pessoa, sem limite de idade. */
  listAwaitingApproval(): Promise<FlowRun[]>;
  /** Os passos de várias execuções, na ordem em que entraram na fila. */
  listStepsOf(runIds: readonly string[]): Promise<FlowStep[]>;
};

/** O banco ou uma transação aberta nele. */
type Connection = Pick<Database, "json"> & Parameters<Parameters<Database["begin"]>[1]>[0];

export class PostgresFlowRunRepository implements FlowRunRepository {
  private readonly database: Database;
  private readonly runMapper: FlowRunMapper;
  private readonly stepMapper: FlowStepMapper;

  constructor(database: Database, runMapper: FlowRunMapper, stepMapper: FlowStepMapper) {
    this.database = database;
    this.runMapper = runMapper;
    this.stepMapper = stepMapper;
  }

  /** A execução e o primeiro passo entram juntos, ou nenhum entra. */
  async begin(run: FlowRun, firstStep: FlowStep): Promise<boolean> {
    const row = this.runMapper.toDatabase(run);
    return this.database.begin(async (transaction) => {
      const { count } = await transaction`
        INSERT INTO flow_runs (id, flow_id, flow_name, diagram, task_id, status, started_at)
        VALUES (${row.id}, ${row.flow_id}, ${row.flow_name}, ${this.json(row.diagram)},
                ${row.task_id}, ${row.status}, ${row.started_at})
        ON CONFLICT (id) DO NOTHING
      `;
      if (count === 0) return false;
      await this.insertStep(transaction, firstStep);
      return true;
    });
  }

  async findRun(runId: string): Promise<FlowRun | null> {
    const [run] = await this.selectRuns(this.database`id = ${runId}`);
    return run ?? null;
  }

  async findStep(stepId: string): Promise<FlowStep | null> {
    const [step] = await this.selectSteps(this.database`id = ${stepId}`);
    return step ?? null;
  }

  listSteps(runId: string): Promise<FlowStep[]> {
    return this.selectSteps(this.database`run_id = ${runId}`);
  }

  async listStepsOf(runIds: readonly string[]): Promise<FlowStep[]> {
    if (runIds.length === 0) return [];
    return this.selectSteps(this.database`run_id IN ${this.database([...runIds])}`);
  }

  listDueSteps(now: Date): Promise<FlowStep[]> {
    return this.selectSteps(this.database`
      status IN ('pending', 'approved') OR (status = 'waiting' AND resume_at <= ${now})
    `);
  }

  listUnfinishedRuns(flowId: string): Promise<FlowRun[]> {
    return this.selectRuns(this.database`
      flow_id = ${flowId} AND status IN ('running', 'waiting', 'needs-approval')
    `);
  }

  listRecent(limit: number): Promise<FlowRun[]> {
    return this.selectRuns(this.database`archived_at IS NULL`, this.database`LIMIT ${limit}`);
  }

  listAwaitingApproval(): Promise<FlowRun[]> {
    return this.selectRuns(this.database`status = 'needs-approval'`);
  }

  async addSteps(steps: readonly FlowStep[]): Promise<void> {
    if (steps.length === 0) return;
    await this.database.begin(async (transaction) => {
      for (const step of steps) await this.insertStep(transaction, step);
    });
  }

  async saveStep(step: FlowStep): Promise<void> {
    const row = this.stepMapper.toDatabase(step);
    await this.database`
      UPDATE flow_steps
         SET status = ${row.status},
             output = ${this.json(row.output)},
             port = ${row.port},
             resume_at = ${row.resume_at},
             failure = ${row.failure},
             failure_detail = ${row.failure_detail},
             updated_at = now()
       WHERE id = ${row.id}
    `;
  }

  async saveRunStatus(runId: string, status: FlowRunStatus): Promise<void> {
    await this.database`
      UPDATE flow_runs SET status = ${status}, updated_at = now() WHERE id = ${runId}
    `;
  }

  private async insertStep(connection: Connection, step: FlowStep): Promise<void> {
    const row = this.stepMapper.toDatabase(step);
    await connection`
      INSERT INTO flow_steps (id, run_id, node_id, status, input, output, port, resume_at, failure,
                              failure_detail)
      VALUES (${row.id}, ${row.run_id}, ${row.node_id}, ${row.status}, ${this.json(row.input)},
              ${this.json(row.output)}, ${row.port}, ${row.resume_at}, ${row.failure},
              ${row.failure_detail})
      ON CONFLICT (id) DO NOTHING
    `;
  }

  private async selectRuns(
    condition: ReturnType<Database>,
    limit = this.database``,
  ): Promise<FlowRun[]> {
    const rows = await this.database<FlowRunModel[]>`
      SELECT id, flow_id, flow_name, diagram, task_id, status, started_at
        FROM flow_runs
       WHERE ${condition}
       ORDER BY started_at DESC, id DESC
       ${limit}
    `;
    return rows.map((row) => this.runMapper.fromDatabase(row));
  }

  private async selectSteps(condition: ReturnType<Database>): Promise<FlowStep[]> {
    const rows = await this.database<FlowStepModel[]>`
      SELECT id, run_id, node_id, status, input, output, port, resume_at, failure, failure_detail
        FROM flow_steps
       WHERE ${condition}
       ORDER BY position
    `;
    return rows.map((row) => this.stepMapper.fromDatabase(row));
  }

  private json(value: unknown) {
    return value === null ? null : this.database.json(value as JsonValue);
  }
}

export class InMemoryFlowRunRepository extends MemoryRunStore implements FlowRunRepository {
  async listRecent(limit: number): Promise<FlowRun[]> {
    return this.newestFirst().slice(0, limit);
  }

  async listAwaitingApproval(): Promise<FlowRun[]> {
    return this.newestFirst().filter((run) => run.status === "needs-approval");
  }

  async listStepsOf(runIds: readonly string[]): Promise<FlowStep[]> {
    return this.steps.filter((step) => runIds.includes(step.runId));
  }

  private newestFirst(): FlowRun[] {
    return this.runs
      .reverse()
      .sort((first, second) => second.startedAt.localeCompare(first.startedAt));
  }
}
