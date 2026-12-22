/** As linhas do banco da automação. O formato de um fluxo e de uma execução é da Trama Engine. */

import type { FlowLinkRefusal, FlowProblemReason } from "trama-engine";
import { flowRunSchema, flowSchema, flowStepSchema } from "trama-engine";
import { z } from "zod";

/** Por que um pedido sobre fluxos é recusado: a tela traduz o motivo em texto. */
export type FlowRefusal =
  | FlowProblemReason
  | FlowLinkRefusal
  | "name-required"
  | "invalid-time"
  | "invalid-amount"
  | "flow-not-found"
  | "notices-not-allowed"
  | "step-not-found"
  | "step-not-waiting";

export const flowRowSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    diagram: z.string(),
    active_since: z.string().nullable(),
  })
  .transform((row) => ({
    id: row.id,
    name: row.name,
    diagram: JSON.parse(row.diagram),
    activeSince: row.active_since,
  }))
  .pipe(flowSchema);

export const flowRunRowSchema = z
  .object({
    id: z.string(),
    flow_id: z.string(),
    flow_name: z.string(),
    diagram: z.string(),
    task_id: z.string().nullable(),
    status: z.string(),
    started_at: z.string(),
  })
  .transform((row) => ({
    id: row.id,
    flowId: row.flow_id,
    flowName: row.flow_name,
    diagram: JSON.parse(row.diagram),
    taskId: row.task_id,
    status: row.status,
    startedAt: row.started_at,
  }))
  .pipe(flowRunSchema);

export const flowStepRowSchema = z
  .object({
    id: z.string(),
    run_id: z.string(),
    node_id: z.string(),
    status: z.string(),
    input: z.string(),
    output: z.string().nullable(),
    port: z.string().nullable(),
    resume_at: z.string().nullable(),
    failure: z.string().nullable(),
    failure_detail: z.string().nullable(),
  })
  .transform((row) => ({
    id: row.id,
    runId: row.run_id,
    nodeId: row.node_id,
    status: row.status,
    input: JSON.parse(row.input),
    output: row.output === null ? null : JSON.parse(row.output),
    port: row.port,
    resumeAt: row.resume_at,
    failure: row.failure,
    failureDetail: row.failure_detail,
  }))
  .pipe(flowStepSchema);
