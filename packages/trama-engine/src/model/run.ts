/* Uma execução e os seus passos. */

import { z } from "zod";
import { flowDataSchema } from "./data.ts";
import { flowDiagramSchema, flowPortSchema } from "./flow.ts";

/**
 * `running` ainda tem passo a dar; `waiting` espera a hora; `needs-approval` espera a pessoa;
 * `cancelled` parou porque o fluxo foi desligado ou apagado.
 */
const flowRunStatusSchema = z.enum([
  "running",
  "waiting",
  "needs-approval",
  "done",
  "failed",
  "refused",
  "cancelled",
]);

/** `approved` é um passo que a pessoa liberou e que ainda não foi dado. */
const flowStepStatusSchema = z.enum([
  "pending",
  "approved",
  "waiting",
  "needs-approval",
  "done",
  "failed",
  "refused",
  "cancelled",
]);

const flowStepFailureSchema = z.enum([
  "script-error",
  "script-timeout",
  "missing-title",
  "missing-due-date",
  "invalid-data",
  "task-not-found",
  "output-mismatch",
  "task-without-money",
  "event-not-found",
  "calendar-not-connected",
  "issue-not-found",
  "github-not-connected",
  "github-not-allowed",
  "spreadsheet-not-found",
  "files-not-connected",
  "files-not-allowed",
  "notices-not-allowed",
  "email-not-found",
  "email-not-connected",
  "email-not-allowed",
  "unexpected",
]);

export const flowRunSchema = z.object({
  id: z.string(),
  flowId: z.string(),
  flowName: z.string(),
  /** O diagrama como estava no começo: mudar o fluxo não muda o que já está em andamento. */
  diagram: flowDiagramSchema,
  /** A tarefa que começou a execução; `null` quando foi o relógio. */
  taskId: z.string().nullable(),
  status: flowRunStatusSchema,
  startedAt: z.iso.datetime(),
});

export const flowStepSchema = z.object({
  /** `execução/bloco`: cada bloco roda no máximo uma vez, e repetir um passo nunca cria outro. */
  id: z.string(),
  runId: z.string(),
  nodeId: z.string(),
  status: flowStepStatusSchema,
  input: flowDataSchema,
  /** `null` enquanto o passo não foi dado. */
  output: flowDataSchema.nullable(),
  /** Por qual saída os dados seguiram; `null` enquanto o passo não foi dado. */
  port: flowPortSchema.nullable(),
  resumeAt: z.iso.datetime().nullable(),
  failure: flowStepFailureSchema.nullable(),
  /** O que o código do script disse ao falhar. */
  failureDetail: z.string().nullable(),
});

export type FlowRun = Readonly<z.output<typeof flowRunSchema>>;
export type FlowRunStatus = FlowRun["status"];
export type FlowStep = Readonly<z.output<typeof flowStepSchema>>;
export type FlowStepStatus = FlowStep["status"];
export type FlowStepFailure = z.output<typeof flowStepFailureSchema>;

export function newStep(runId: string, nodeId: string, input: FlowStep["input"]) {
  const step: FlowStep = {
    id: `${runId}/${nodeId}`,
    runId,
    nodeId,
    status: "pending",
    input,
    output: null,
    port: null,
    resumeAt: null,
    failure: null,
    failureDetail: null,
  };
  return step;
}

/** A situação da execução, a partir dos passos: o que ainda pede atenção vem primeiro. */
export function statusOfRun(steps: readonly FlowStep[]): FlowRunStatus {
  const has = (...statuses: FlowStepStatus[]) =>
    steps.some((step) => statuses.includes(step.status));
  if (has("pending", "approved")) return "running";
  if (has("needs-approval")) return "needs-approval";
  if (has("waiting")) return "waiting";
  if (has("failed")) return "failed";
  if (has("cancelled")) return "cancelled";
  return has("refused") ? "refused" : "done";
}
