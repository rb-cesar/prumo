import type { FlowRun, FlowRunStatus, FlowStep } from "../model/run.ts";
import type { RunStore } from "../ports/run-store.ts";

/** As execuções na memória: para os testes. */
export class MemoryRunStore implements RunStore {
  private readonly runsById = new Map<string, FlowRun>();
  private readonly stepsById = new Map<string, FlowStep>();

  get runs(): FlowRun[] {
    return [...this.runsById.values()];
  }

  get steps(): FlowStep[] {
    return [...this.stepsById.values()];
  }

  async begin(run: FlowRun, firstStep: FlowStep): Promise<boolean> {
    if (this.runsById.has(run.id)) return false;
    this.runsById.set(run.id, run);
    this.stepsById.set(firstStep.id, firstStep);
    return true;
  }

  async findRun(runId: string): Promise<FlowRun | null> {
    return this.runsById.get(runId) ?? null;
  }

  async findStep(stepId: string): Promise<FlowStep | null> {
    return this.stepsById.get(stepId) ?? null;
  }

  async listSteps(runId: string): Promise<FlowStep[]> {
    return this.steps.filter((step) => step.runId === runId);
  }

  async listDueSteps(now: Date): Promise<FlowStep[]> {
    return this.steps.filter(
      ({ status, resumeAt }) =>
        status === "pending" ||
        status === "approved" ||
        (status === "waiting" && resumeAt !== null && new Date(resumeAt) <= now),
    );
  }

  async listUnfinishedRuns(flowId: string): Promise<FlowRun[]> {
    return this.runs.filter(
      (run) =>
        run.flowId === flowId && ["running", "waiting", "needs-approval"].includes(run.status),
    );
  }

  async addSteps(steps: readonly FlowStep[]): Promise<void> {
    for (const step of steps) if (!this.stepsById.has(step.id)) this.stepsById.set(step.id, step);
  }

  async saveStep(step: FlowStep): Promise<void> {
    this.stepsById.set(step.id, step);
  }

  async saveRunStatus(runId: string, status: FlowRunStatus): Promise<void> {
    const run = this.runsById.get(runId);
    if (run !== undefined) this.runsById.set(runId, { ...run, status });
  }
}
