/*
 * As portas do motor: tudo o que ele precisa do mundo de fora. O motor só conhece estes tipos; quem
 * usa o motor entrega as implementações (no app, banco, tarefas e avisos; nos testes, a memória).
 */

import type { FlowData } from "./data.ts";
import type { Flow } from "./flow.ts";
import type { FlowRun, FlowRunStatus, FlowStep } from "./run.ts";

/** Os fluxos que estão observando. */
export type ActiveFlows = { listActive(): Promise<Flow[]> };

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

export type NewFlowTask = {
  /** Sempre o mesmo para o mesmo passo: repetir não cria outra tarefa. */
  id: string;
  title: string;
  milestoneId: string | null;
  money: { amountInCents: number; direction: "expense" | "income" } | null;
  isBornClosed: boolean;
};

export type TaskActions = {
  create(task: NewFlowTask): Promise<void>;
  /** `false` se a tarefa não existe mais. */
  changeDueDate(taskId: string, dueDate: string): Promise<boolean>;
};

export type Notices = {
  /** `at` nulo avisa agora. `false` se o aparelho não deixou avisar. */
  send(notice: { id: string; text: string; at: Date | null }): Promise<boolean>;
};

export type ScriptRequest = {
  /** Os nomes que a função recebe, na ordem em que aparecem. */
  argumentNames: readonly string[];
  /** O corpo da função. */
  body: string;
  input: FlowData;
};

export type ScriptOutcome =
  | { ok: true; output: FlowData }
  | { ok: false; reason: "script-error" | "script-timeout"; detail: string };

/** Roda o código da pessoa isolado: sem tela, sem rede, sem os dados do app, com tempo contado. */
export type ScriptSandbox = { run(request: ScriptRequest): Promise<ScriptOutcome> };

/** O que os blocos podem usar para agir. */
export type FlowTools = {
  now(): Date;
  /** O fuso da pessoa; sem ele, vale o do aparelho. */
  timeZone?: string;
  tasks: TaskActions;
  notices: Notices;
  scripts: ScriptSandbox;
};
