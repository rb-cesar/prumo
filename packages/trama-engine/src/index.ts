/* A porta de quem roda os fluxos: o motor, as portas dele e os formatos. Para montar, `editor.ts`. */

export type {
  ActionOutcome,
  DirectAction,
  ServiceTools,
} from "./editor/direct-action.ts";
export {
  buildAction,
  directActionSchema,
  directGuide,
  isDeletion,
  runAction,
} from "./editor/direct-action.ts";
export type { BuiltPlan, FlowPlan, PlanLine } from "./editor/flow-plan.ts";
export { buildPlan, flowPlanSchema, planGuide } from "./editor/flow-plan.ts";
export type { Directory as FlowPlanDirectory } from "./editor/params.ts";
export type { RehearsalStep, RehearsedDiagram } from "./editor/rehearsal.ts";
export { rehearse } from "./editor/rehearsal.ts";
export type { ExternalSignal, FlowSignal } from "./events/signal.ts";
export type { ConnectionStatus, ExternalAdapter, ExternalReading } from "./external/adapter.ts";
export { deliverExternalSignals } from "./external/inbox.ts";
export { listenedChannels } from "./external/listening.ts";
export type {
  RunNowOutcome,
  RunNowRefusal,
  StepOutcome,
  StepRefusal,
} from "./kernel/trama-engine.ts";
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
  GitHubEventType,
  GitHubItem,
} from "./plugins/external/github/events/index.ts";
export {
  GITHUB_EVENT_TYPES,
  gitHubEventFactory,
} from "./plugins/external/github/events/index.ts";
export { GITHUB_SERVICE } from "./plugins/external/github/service.ts";
export type { EmailItem } from "./plugins/external/gmail/events/index.ts";
export { emailEventFactory } from "./plugins/external/gmail/events/index.ts";
export { GMAIL_SERVICE } from "./plugins/external/gmail/service.ts";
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
  ListedCalendarEvent,
  NewCalendarEvent,
} from "./ports/calendar.ts";
export type { EmailActions, EmailFailure, EmailSearch, ListedEmail } from "./ports/email.ts";
export type { FlowTools } from "./ports/flow-tools.ts";
export type {
  CreatedIssue,
  GitHubActions,
  GitHubFailure,
  GitHubIssueDetail,
  GitHubListedItem,
  GitHubListKind,
} from "./ports/github.ts";
export type {
  GoogleFileActions,
  GoogleFileFailure,
  ListedFile,
  SheetCell,
  SheetRow,
  WrittenFile,
} from "./ports/google-files.ts";
export type { ListedFlowMilestone, MilestoneActions } from "./ports/milestone-actions.ts";
export type { Notices } from "./ports/notices.ts";
export type { RunStore } from "./ports/run-store.ts";
export type { ScriptOutcome, ScriptRequest, ScriptSandbox } from "./ports/script-sandbox.ts";
export type {
  ChangeAmountOutcome,
  ListedFlowTask,
  NewFlowTask,
  TaskActions,
  TaskFilter,
} from "./ports/task-actions.ts";
