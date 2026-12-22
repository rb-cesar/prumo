/*
 * A porta do editor: os formatos e o que se faz com um diagrama enquanto a pessoa o monta. Aqui não há
 * executor: quem desenha o fluxo não precisa saber rodá-lo.
 */

export type { FlowBlockFamily } from "./block.ts";
export type { ConditionTest } from "./blocks/condition.block.ts";
export type { FlowData, FlowField, FlowFieldKind } from "./data.ts";
export type {
  FlowLinkOutcome,
  FlowLinkRefusal,
  FlowProblem,
  FlowProblemReason,
} from "./diagram.ts";
export { link } from "./diagram.ts";
export type { AddedBlock, BlockPlace } from "./diagram-editing.ts";
export {
  addBlock,
  BLOCK_WIDTH,
  fillScript,
  listBlockTypes,
  removeBlock,
  removeEdge,
  replaceBlock,
} from "./diagram-editing.ts";
export type { InspectedBlock, InspectedDiagram, InspectedScript } from "./diagram-inspection.ts";
export { inspectDiagram } from "./diagram-inspection.ts";
export type {
  Flow,
  FlowDiagram,
  FlowEdge,
  FlowNode,
  FlowNodeOf,
  FlowNodeType,
  FlowPort,
  FlowSettingsOf,
} from "./flow.ts";
export type { FlowRunStatus, FlowStepFailure } from "./run.ts";
export type { RehearsedDiagram } from "./script-writing.ts";
export { adoptSamples } from "./script-writing.ts";
