/* A porta de quem roda os fluxos: o motor, as portas dele e os formatos. Para montar, `editor.ts`. */

export type { RehearsalStep, RehearsedDiagram } from "./editor/rehearsal.ts";
export { rehearse } from "./editor/rehearsal.ts";
export type { ExternalSignal, FlowSignal } from "./events/signal.ts";
export type { ConnectionStatus, ExternalAdapter, ExternalReading } from "./external/adapter.ts";
export { deliverExternalSignals } from "./external/inbox.ts";
export { listenedChannels } from "./external/listening.ts";
export type { StepOutcome, StepRefusal } from "./kernel/trama-engine.ts";
export { TramaEngine } from "./kernel/trama-engine.ts";
export type { FlowData } from "./model/data.ts";
export { flowDataSchema } from "./model/data.ts";
export type { FlowLinkRefusal, FlowProblemReason } from "./model/diagram.ts";
export { problemOf } from "./model/diagram.ts";
export type { Flow, FlowDiagram, FlowNode } from "./model/flow.ts";
export { flowDiagramSchema, flowSchema } from "./model/flow.ts";
export { dayOf, momentAt, timeOf } from "./model/moments.ts";
export type { FlowRun, FlowRunStatus, FlowStep } from "./model/run.ts";
export { flowRunSchema, flowStepSchema } from "./model/run.ts";
export type {
  CalendarEventType,
  CalendarItem,
} from "./plugins/external/google-calendar/events/index.ts";
export { calendarEventFactory } from "./plugins/external/google-calendar/events/index.ts";
export { CALENDAR_SERVICE } from "./plugins/external/google-calendar/service.ts";
export type { ActiveFlows } from "./ports/active-flows.ts";
export type {
  CalendarActions,
  CalendarChange,
  CalendarEventFields,
  CalendarOutcome,
  NewCalendarEvent,
} from "./ports/calendar.ts";
export type { Notices } from "./ports/notices.ts";
export type { RunStore } from "./ports/run-store.ts";
export type { ScriptOutcome, ScriptRequest, ScriptSandbox } from "./ports/script-sandbox.ts";
export type { ChangeAmountOutcome, NewFlowTask, TaskActions } from "./ports/task-actions.ts";
