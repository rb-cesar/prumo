/*
 * A porta do editor: os formatos e o que se faz com um diagrama enquanto a pessoa o monta. Aqui não há
 * executor: quem desenha o fluxo não precisa saber rodá-lo.
 */

export type { StepData } from "./editor/action-steps.ts";
export {
  addStep,
  addTrigger,
  connectSteps,
  incomingOf,
  orderedSteps,
  placeAtEnd,
  stepData,
} from "./editor/action-steps.ts";
export type { FlowAction } from "./editor/actions.ts";
export { actionById, actionOf, listActions, whenText } from "./editor/actions.ts";
export type { AddedBlock, BlockPlace } from "./editor/diagram-editing.ts";
export {
  addBlock,
  BLOCK_WIDTH,
  canStartNow,
  listBlockTypes,
  removeBlock,
  removeEdge,
  removeStep,
  replaceBlock,
} from "./editor/diagram-editing.ts";
export type {
  InspectedBlock,
  InspectedDiagram,
} from "./editor/diagram-inspection.ts";
export { inspectDiagram } from "./editor/diagram-inspection.ts";
export { isDeletion } from "./editor/direct-action.ts";
export type { BuiltPlan, FlowPlan, PlanLine } from "./editor/flow-plan.ts";
export { buildPlan, flowPlanSchema, planGuide } from "./editor/flow-plan.ts";
export type { Spot } from "./editor/layout.ts";
export { placeAfter } from "./editor/layout.ts";
export {
  connectBlocks,
  hasNewReading,
  outputsOfReturn,
  readInputsOf,
  withTriggerExamples,
} from "./editor/node-fields.ts";
export type {
  Choice,
  Directory,
  Named,
  ParamContext,
  Settings,
  Written,
} from "./editor/params.ts";
export { choicesOf, readParam, visibleParams, writeParam } from "./editor/params.ts";
export type { RehearsalStep, RehearsedDiagram } from "./editor/rehearsal.ts";
export { adoptSamples } from "./editor/rehearsal.ts";
export type { FlowBlockFamily } from "./kernel/block.ts";
export type { ActionDescription, ParamDescription, ParamKind } from "./kernel/description.ts";
export type { Comparison } from "./model/comparison.ts";
export { COMPARISONS_BY_KIND, needsOperand } from "./model/comparison.ts";
export type { FlowData, FlowField, FlowFieldKind } from "./model/data.ts";
export { FIELD_NAME, SAMPLE_TASK } from "./model/data.ts";
export type {
  ArrivingField,
  FlowFieldMismatch,
  FlowLinkOutcome,
  FlowLinkRefusal,
  FlowProblem,
  FlowProblemReason,
} from "./model/diagram.ts";
export { arrivingFields } from "./model/diagram.ts";
export type { EachMode } from "./model/each.ts";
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
export { columnsOf, namedItem } from "./model/list.ts";
export type { FlowRunStatus, FlowStepFailure } from "./model/run.ts";
export type { TextPart, TextSource, ValueSource } from "./model/value-source.ts";
export { resolveText } from "./model/value-source.ts";
export { previewOf } from "./model/written-value.ts";
export type { ConditionSettings } from "./node/condition.ts";
export type { FilterSettings } from "./node/filter.ts";
export type { MapColumn, MapSettings } from "./node/map.ts";
export type { NodeInputField, NodeOutputField } from "./node/node.ts";
export type { GitHubEventType } from "./plugins/external/github/events/index.ts";
export type {
  GitHubActionSettings,
  GitHubOperation,
} from "./plugins/external/github/github.action.ts";
export type { GitHubTriggerSettings } from "./plugins/external/github/github.trigger.ts";
export type {
  CalendarActionSettings,
  CalendarDuration,
  CalendarOperation,
} from "./plugins/external/google-calendar/calendar.action.ts";
export type {
  CalendarTriggerEvent,
  CalendarTriggerSettings,
} from "./plugins/external/google-calendar/calendar.trigger.ts";
export type {
  DriveActionSettings,
  DriveOperation,
} from "./plugins/external/google-drive/drive.action.ts";
export type {
  SheetsActionSettings,
  SheetsOperation,
} from "./plugins/external/google-sheets/sheets.action.ts";
export type {
  MilestoneActionSettings,
  MilestoneOperation,
} from "./plugins/internal/milestone/milestone.action.ts";
export type { MilestoneTriggerEvent } from "./plugins/internal/milestone/milestone.trigger.ts";
export type { TaskActionSettings, TaskOperation } from "./plugins/internal/task/task.action.ts";
export { VALUE_KIND_BY_OPERATION } from "./plugins/internal/task/task.action.ts";
export type { TaskTriggerEvent } from "./plugins/internal/task/task.trigger.ts";
