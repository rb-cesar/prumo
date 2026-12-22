import type { FlowRun, FlowRunStatus, FlowStep, RunStore } from "trama-engine";
import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlCommand, SqlDatabase, SqlValue } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import { flowRunRowSchema, flowStepRowSchema } from "../schemas/flow.schema";

/** A ponte entre o app e as execuções guardadas: o que o motor pede e o que o histórico lê. */
export type FlowRunRepository = RunStore & {
  /** As execuções mais novas primeiro. */
  listRecent(limit: number): Promise<FlowRun[]>;
  /** As que esperam o ok da pessoa, sem limite de idade. */
  listAwaitingApproval(): Promise<FlowRun[]>;
};

const SELECT_RUNS = `SELECT id, flow_id, flow_name, diagram, task_id, status, started_at
                       FROM flow_runs WHERE deleted_at IS NULL`;
const SELECT_STEPS = `SELECT id, run_id, node_id, status, input, output, port, resume_at, failure,
                             failure_detail
                        FROM flow_steps WHERE deleted_at IS NULL`;

export class SqliteFlowRunRepository implements FlowRunRepository {
  private readonly database: SqlDatabase;
  private readonly clock: Clock;

  constructor(database: SqlDatabase = appDatabase, clock: Clock = new SystemClock()) {
    this.database = database;
    this.clock = clock;
  }

  /** A execução e o primeiro passo entram juntos, ou nenhum entra. */
  async begin(run: FlowRun, firstStep: FlowStep): Promise<boolean> {
    if ((await this.findRun(run.id)) !== null) return false;
    await this.database.runAll([this.insertRunCommand(run), this.insertStepCommand(firstStep)]);
    return true;
  }

  async findRun(runId: string): Promise<FlowRun | null> {
    const [run] = await this.queryRuns(`${SELECT_RUNS} AND id = ?`, [runId]);
    return run ?? null;
  }

  async findStep(stepId: string): Promise<FlowStep | null> {
    const [step] = await this.querySteps(`${SELECT_STEPS} AND id = ?`, [stepId]);
    return step ?? null;
  }

  listSteps(runId: string): Promise<FlowStep[]> {
    return this.querySteps(`${SELECT_STEPS} AND run_id = ? ORDER BY rowid`, [runId]);
  }

  listDueSteps(now: Date): Promise<FlowStep[]> {
    return this.querySteps(
      `${SELECT_STEPS}
         AND (status IN ('pending', 'approved') OR (status = 'waiting' AND resume_at <= ?))
       ORDER BY rowid`,
      [now.toISOString()],
    );
  }

  listUnfinishedRuns(flowId: string): Promise<FlowRun[]> {
    return this.queryRuns(
      `${SELECT_RUNS} AND flow_id = ? AND status IN ('running', 'waiting', 'needs-approval')`,
      [flowId],
    );
  }

  listRecent(limit: number): Promise<FlowRun[]> {
    return this.queryRuns(`${SELECT_RUNS} ORDER BY started_at DESC, rowid DESC LIMIT ?`, [limit]);
  }

  listAwaitingApproval(): Promise<FlowRun[]> {
    return this.queryRuns(`${SELECT_RUNS} AND status = 'needs-approval' ORDER BY started_at DESC`);
  }

  async addSteps(steps: readonly FlowStep[]): Promise<void> {
    if (steps.length === 0) return;
    await this.database.runAll(steps.map((step) => this.insertStepCommand(step)));
  }

  async saveStep(step: FlowStep): Promise<void> {
    await this.database.run(
      `UPDATE flow_steps SET status = ?, output = ?, port = ?, resume_at = ?, failure = ?,
                             failure_detail = ?, updated_at = ?
        WHERE id = ?`,
      [
        step.status,
        step.output === null ? null : JSON.stringify(step.output),
        step.port,
        step.resumeAt,
        step.failure,
        step.failureDetail,
        this.now(),
        step.id,
      ],
    );
  }

  async saveRunStatus(runId: string, status: FlowRunStatus): Promise<void> {
    await this.database.run("UPDATE flow_runs SET status = ?, updated_at = ? WHERE id = ?", [
      status,
      this.now(),
      runId,
    ]);
  }

  private insertRunCommand(run: FlowRun): SqlCommand {
    return {
      sql: `INSERT INTO flow_runs (id, flow_id, flow_name, diagram, task_id, status, started_at,
                                   updated_at, deleted_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      parameters: [
        run.id,
        run.flowId,
        run.flowName,
        JSON.stringify(run.diagram),
        run.taskId,
        run.status,
        run.startedAt,
        this.now(),
      ],
    };
  }

  private insertStepCommand(step: FlowStep): SqlCommand {
    return {
      sql: `INSERT INTO flow_steps (id, run_id, node_id, status, input, output, port, resume_at,
                                    failure, failure_detail, updated_at, deleted_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
            ON CONFLICT (id) DO NOTHING`,
      parameters: [
        step.id,
        step.runId,
        step.nodeId,
        step.status,
        JSON.stringify(step.input),
        step.output === null ? null : JSON.stringify(step.output),
        step.port,
        step.resumeAt,
        step.failure,
        step.failureDetail,
        this.now(),
      ],
    };
  }

  private now(): string {
    return this.clock.now().toISOString();
  }

  private async queryRuns(sql: string, parameters: SqlValue[] = []): Promise<FlowRun[]> {
    const rows = await this.database.queryAll<unknown>(sql, parameters);
    return rows.map((row) => flowRunRowSchema.parse(row));
  }

  private async querySteps(sql: string, parameters: SqlValue[]): Promise<FlowStep[]> {
    const rows = await this.database.queryAll<unknown>(sql, parameters);
    return rows.map((row) => flowStepRowSchema.parse(row));
  }
}
