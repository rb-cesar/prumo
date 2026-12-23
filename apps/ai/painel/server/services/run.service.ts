// Um run por vez (a placa só aguenta um): roda as etapas em ordem e guarda o que aconteceu.
import type { RunKind, RunStatus } from "../../shared/run.ts";
import type { Step } from "../domain/pipeline.ts";
import type { ProcessRunner, RunningProcess } from "../infra/process-runner.ts";
import type { RunRecord, RunRepository } from "../repositories/run.repository.ts";

export class RunInProgressError extends Error {}
export class MissingSetupError extends Error {}

export type RunServiceDependencies = {
  repository: RunRepository;
  runner: ProcessRunner;
  stepsFor: (kind: RunKind, id: string, folder: string) => Step[];
  /** O que falta no PC; vazio quando dá para começar. */
  findProblems: () => string[];
  workingFolder: string;
  /** A reescrita pelo Ollama usa a mesma placa do treino. */
  isGpuBusy?: () => boolean;
  now?: () => Date;
};

type Active = { id: string; process: RunningProcess | null; stopRequested: boolean };

export class RunService {
  private readonly dependencies: RunServiceDependencies;
  private active: Active | null = null;

  constructor(dependencies: RunServiceDependencies) {
    this.dependencies = dependencies;
  }

  /** Um run que ficou "rodando" é de um painel que foi fechado no meio. */
  closeAbandonedRuns(): void {
    for (const run of this.dependencies.repository.list()) {
      if (run.status === "rodando") this.finish(run, "interrompido");
    }
  }

  start(kind: RunKind): RunRecord {
    if (this.active) throw new RunInProgressError("Já há um run em andamento.");
    if (this.dependencies.isGpuBusy?.()) {
      throw new RunInProgressError("Espere a reescrita das frases terminar: ela usa a placa.");
    }
    const problems = this.dependencies.findProblems();
    if (problems.length > 0) throw new MissingSetupError(problems.join(" "));

    const startedAt = this.now();
    const id = `${startedAt.replaceAll(/\D/g, "").slice(0, 14)}-${kind}`;
    const folder = this.dependencies.repository.folderOf(id);
    const steps = this.dependencies.stepsFor(kind, id, folder);
    const run: RunRecord = {
      id,
      kind,
      status: "rodando",
      startedAt,
      finishedAt: null,
      steps: steps.map((step) => step.name),
      currentStep: 0,
      stepOffset: 0,
    };
    this.dependencies.repository.save(run);
    const active: Active = { id, process: null, stopRequested: false };
    this.active = active;
    void this.execute(run, steps, active);
    return run;
  }

  stop(id: string): boolean {
    if (this.active?.id !== id) return false;
    this.active.stopRequested = true;
    this.active.process?.stop();
    return true;
  }

  isRunning(): boolean {
    return this.active !== null;
  }

  stopAll(): void {
    if (this.active) this.stop(this.active.id);
  }

  private async execute(run: RunRecord, steps: Step[], active: Active): Promise<void> {
    const { repository, runner, workingFolder } = this.dependencies;
    let status: RunStatus = "concluido";
    try {
      for (const [index, step] of steps.entries()) {
        repository.appendLog(run.id, `\n=== ${step.name} ===\n`);
        run.currentStep = index;
        run.stepOffset = repository.logSize(run.id);
        repository.save(run);
        active.process = runner(step.command, step.args, workingFolder, (chunk) =>
          repository.appendLog(run.id, chunk),
        );
        const code = await active.process.finished;
        if (active.stopRequested) status = "parado";
        else if (code !== 0) status = "falhou";
        if (status !== "concluido") break;
      }
    } catch (error) {
      status = "falhou";
      repository.appendLog(run.id, `\n${error instanceof Error ? error.message : error}\n`);
    }
    this.active = null;
    this.finish(run, status);
  }

  private finish(run: RunRecord, status: RunStatus): void {
    this.dependencies.repository.save({ ...run, status, finishedAt: this.now() });
  }

  private now(): string {
    return (this.dependencies.now?.() ?? new Date()).toISOString();
  }
}
