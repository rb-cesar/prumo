/* Porta: guardar e ler execuções. */

import type { FlowRun, FlowRunStatus, FlowStep } from "../model/run.ts";

/** Onde ficam as execuções. Gravar duas vezes o mesmo começo ou o mesmo passo não duplica nada. */
export type RunStore = {
  /** Guarda a execução e o primeiro passo, se ainda não existirem. Diz se são novos. */
  begin(run: FlowRun, firstStep: FlowStep): Promise<boolean>;
  findRun(runId: string): Promise<FlowRun | null>;
  findStep(stepId: string): Promise<FlowStep | null>;
  listSteps(runId: string): Promise<FlowStep[]>;
  /** Os passos que já podem ser dados: pendentes, liberados e os que esperavam até agora. */
  listDueSteps(now: Date): Promise<FlowStep[]>;
  listUnfinishedRuns(flowId: string): Promise<FlowRun[]>;
  /** Guarda só os que ainda não existem. */
  addSteps(steps: readonly FlowStep[]): Promise<void>;
  saveStep(step: FlowStep): Promise<void>;
  saveRunStatus(runId: string, status: FlowRunStatus): Promise<void>;
};
