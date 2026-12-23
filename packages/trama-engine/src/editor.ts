/*
 * A porta do editor: os formatos e o que se faz com um diagrama enquanto a pessoa o monta. Aqui não há
 * executor: quem desenha o fluxo não precisa saber rodá-lo.
 */

export type { AddedBlock, BlockPlace } from "./editor/diagram-editing.ts";
export {
  addBlock,
  BLOCK_WIDTH,
  fillScript,
  listBlockTypes,
  removeBlock,
  removeEdge,
  replaceBlock,
} from "./editor/diagram-editing.ts";
export type {
  InspectedBlock,
  InspectedDiagram,
  InspectedScript,
} from "./editor/diagram-inspection.ts";
export { inspectDiagram } from "./editor/diagram-inspection.ts";
export type { RehearsedDiagram } from "./editor/script-writing.ts";
export { adoptSamples } from "./editor/script-writing.ts";
export type { FlowBlockFamily } from "./kernel/block.ts";
export type { FlowData, FlowField, FlowFieldKind } from "./model/data.ts";
export type {
  FlowLinkOutcome,
  FlowLinkRefusal,
  FlowProblem,
  FlowProblemReason,
} from "./model/diagram.ts";
export { link } from "./model/diagram.ts";
export type {
  Flow,
  FlowDiagram,
  FlowEdge,
  FlowNode,
  FlowNodeOf,
  FlowNodeType,
  FlowPort,
  FlowSettingsOf,
} from "./model/flow.ts";
export type { FlowRunStatus, FlowStepFailure } from "./model/run.ts";
export type { ConditionTest } from "./plugins/logic/condition.block.ts";
