/** O que o app e a API trocam sobre fluxos. O formato de um fluxo e de uma execução é da Trama Engine. */

import {
  type FlowLinkRefusal,
  type FlowNode,
  type FlowProblemReason,
  flowDiagramSchema,
  flowPlanSchema,
  flowRunSchema,
  flowSchema,
  flowStepSchema,
  type PlanLine,
  type RehearsedDiagram,
  type RunNowRefusal,
  type StepRefusal,
} from "trama-engine";
import { z } from "zod";

/** Por que um pedido sobre fluxos é recusado: a tela traduz o motivo em texto. */
export type FlowRefusal =
  | FlowProblemReason
  | FlowLinkRefusal
  | StepRefusal
  | RunNowRefusal
  | "invalid-id"
  | "name-required"
  | "invalid-time"
  | "invalid-amount"
  | "invalid-field-name"
  | "flow-not-found"
  /** O plano aceito já não serve: algo nele sumiu. */
  | "plan-outdated"
  /** Um Node que este lado não conhece: app e API de versões diferentes. */
  | "unknown-block"
  /** Dito pelo aparelho, antes de o pedido sair. */
  | "notices-not-allowed";

/** Nasce vazio e desligado. */
export const createFlowRequestSchema = flowSchema
  .pick({ name: true })
  .extend({ id: z.uuid("invalid-id") });

/** O plano aceito no chat. `id` é o do plano: tocar duas vezes não cria dois. */
export const createPlannedFlowRequestSchema = z.object({
  id: z.uuid("invalid-id"),
  plan: flowPlanSchema,
  isOn: z.boolean(),
});

/** O que a assistente devolve ao propor uma automação: nada foi criado ainda. */
export type FlowProposal = {
  planId: string;
  name: string;
  lines: PlanLine[];
  /** O que o app manda de volta no toque em criar. */
  plan: z.input<typeof flowPlanSchema>;
};

/** O que não vier fica como está. */
export const editFlowRequestSchema = flowSchema.pick({ name: true, diagram: true }).partial();

export const flowActivityRequestSchema = z.object({ isOn: z.boolean() });

export const rehearseFlowRequestSchema = z.object({ diagram: flowDiagramSchema });

/** Rodar agora. O mesmo `requestId` não roda duas vezes. */
export const runFlowRequestSchema = z.object({
  requestId: z.uuid("invalid-id"),
  /** Só o que leva até este bloco; sem ele, o fluxo inteiro. */
  untilNodeId: z.string().optional(),
});

/** O fluxo no endereço: um id malformado é de um fluxo que não existe. */
export const flowAddressSchema = z.object({ flowId: z.uuid("flow-not-found") });

/** A resposta da pessoa a passos que esperam o ok ou que falharam. */
export const answerStepsRequestSchema = z.object({
  answer: z.enum(["approve", "refuse", "retry"]),
  stepIds: z.array(z.string()).min(1),
});

export type RunFlowRequest = z.infer<typeof runFlowRequestSchema>;
export type CreateFlowRequest = z.infer<typeof createFlowRequestSchema>;
export type CreatePlannedFlowRequest = z.infer<typeof createPlannedFlowRequestSchema>;
export type EditFlowRequest = z.infer<typeof editFlowRequestSchema>;
export type StepAnswer = z.infer<typeof answerStepsRequestSchema>["answer"];

export const flowListResponseSchema = z.object({ flows: z.array(flowSchema) });

/** Um passo com o bloco como estava no começo da execução. */
const recordedStepSchema = z.object({ step: flowStepSchema, node: z.custom<FlowNode>() });

const recordedRunSchema = z.object({
  run: flowRunSchema,
  /** Na ordem em que entraram na fila. */
  steps: z.array(recordedStepSchema),
});

export const flowRunListResponseSchema = z.object({
  today: z.iso.date(),
  /** Da mais nova para a mais antiga, até um limite. */
  recentRuns: z.array(recordedRunSchema),
  /** As que têm algum passo esperando o ok, por mais antigas que sejam. */
  runsAwaitingApproval: z.array(recordedRunSchema),
});

/** Um aviso que um fluxo mandou e que o celular ainda não recebeu. */
export const flowNoticeSchema = z.object({
  id: z.string(),
  text: z.string(),
  /** Quando mostrar (ISO, UTC); `null` é assim que chegar. */
  showAt: z.iso.datetime().nullable(),
});

export const flowNoticeListResponseSchema = z.object({ notices: z.array(flowNoticeSchema) });

export const deliveredNoticesRequestSchema = z.object({ noticeIds: z.array(z.string()).min(1) });

export type FlowListResponse = z.infer<typeof flowListResponseSchema>;
export type RecordedStep = z.infer<typeof recordedStepSchema>;
export type RecordedRun = z.infer<typeof recordedRunSchema>;
export type FlowRunListResponse = z.infer<typeof flowRunListResponseSchema>;
export type FlowNotice = z.infer<typeof flowNoticeSchema>;
export type FlowNoticeListResponse = z.infer<typeof flowNoticeListResponseSchema>;
/** O diagrama com o que os scripts devolveram no ensaio, e o que cada um disse ao falhar. */
export type RehearseFlowResponse = RehearsedDiagram;
