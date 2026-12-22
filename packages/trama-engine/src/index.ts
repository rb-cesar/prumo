/* A porta de entrada do pacote: o que quem usa a Trama Engine pode importar. */

export type { FlowBlockFamily, FlowSignal } from "./block";
export type { ConditionTest } from "./blocks/condition.block";
export type { FlowData, FlowField, FlowFieldKind } from "./data";
export { flowDataSchema } from "./data";
export type {
  FlowDemand,
  FlowLinkOutcome,
  FlowLinkRefusal,
  FlowProblem,
  FlowProblemReason,
} from "./diagram";
export {
  argumentNamesOf,
  demandAfter,
  isSameEdge,
  link,
  linkedNodeIds,
  needsMoneyApproval,
  problemOf,
  rehearsalOf,
  requireNode,
  sampleInputOf,
} from "./diagram";
export type {
  Flow,
  FlowDiagram,
  FlowEdge,
  FlowNode,
  FlowNodeOf,
  FlowNodeType,
  FlowPort,
  FlowSettingsOf,
} from "./flow";
export { blockOf, familyOf, flowDiagramSchema, flowSchema, portsOf } from "./flow";
export { dayOf, momentAt, timeOf } from "./moments";
export type {
  ActiveFlows,
  FlowTools,
  NewFlowTask,
  Notices,
  RunStore,
  ScriptOutcome,
  ScriptRequest,
  ScriptSandbox,
  TaskActions,
} from "./ports";
export { BLOCKS } from "./registry";
export type { FlowRun, FlowRunStatus, FlowStep, FlowStepFailure, FlowStepStatus } from "./run";
export { flowRunSchema, flowStepSchema } from "./run";
export type { RehearsedDiagram } from "./script-writing";
export {
  bodyWithFields,
  rehearseScripts,
  starterBody,
  undeliveredFields,
} from "./script-writing";
export type { StepOutcome, StepRefusal } from "./trama-engine";
export { TramaEngine } from "./trama-engine";
