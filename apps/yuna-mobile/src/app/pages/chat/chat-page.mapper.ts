/*
 * A conversa como a tela mostra: as etapas, os balões, os cartões do que mudou, o pedido de ok e o
 * Desfazer.
 */

import { Money } from "@prumo/shared/helpers/money";
import type { NoticeTasks } from "@prumo/shared/schemas/chat-notice.schema";
import type { FlowProposal } from "@prumo/shared/schemas/flow.schema";
import type { UIMessage } from "ai";
import { isDeletion } from "trama-engine/editor";
import type { ReactionName, Reply } from "yuna-character";
import { type ServiceInput, serviceTitle, targetName } from "./service-action.mapper";

/** Como voltar atrás no que uma tool fez, pelas mesmas rotas das telas. */
export type UndoStep =
  | { kind: "remove-task" | "reopen-task" | "remove-milestone" | "reopen-milestone"; id: string }
  | { kind: "restore-task"; id: string; before: Record<string, unknown> }
  | { kind: "restore-milestone"; id: string; before: Record<string, unknown> };

export type StepState = "next" | "now" | "done" | "failed";

/** `name` é o item citado, que aparece em negrito. */
export type Step = { id: string; label: string; name?: string; state: StepState };

export type ChatEntry =
  | { kind: "bubble"; key: string; messageId: string; mine: boolean; text: string }
  | { kind: "steps"; key: string; steps: Step[] }
  /** O balão dos três pontinhos. */
  | { kind: "typing"; key: string }
  | { kind: "tasks"; key: string; ids: string[]; summary: string | null }
  | { kind: "milestones"; key: string; ids: string[] }
  /** Uma automação proposta: nada foi criado. `isLatest` é o plano que ainda vale. */
  | ({ kind: "plan"; key: string; isLatest: boolean } & FlowProposal)
  /** `title` é o nome do que vai ser apagado; `null` para o que se acha pelo `targetId`. */
  | {
      kind: "approval";
      key: string;
      approvalId: string;
      question: string;
      targetId: string;
      title: string | null;
    }
  | { kind: "note"; key: string; text: string }
  /** O pedido parou num serviço que falta conectar. */
  | { kind: "profile-shortcut"; key: string }
  | { kind: "undo"; key: string; steps: UndoStep[] };

/** Cartão demais enche a conversa: o resto se vê na aba. */
const MOST_CARDS = 5;

type ToolPart = {
  type: string;
  state: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  approval?: { id: string; approved?: boolean };
};

const moneyText = (cents: unknown) => Money.ofCents(Number(cents)).format();

function listSummary(output: Record<string, unknown>): string | null {
  const parts = [`${output.count} no total`];
  if (output.openExpenseInCents) parts.push(`a pagar ${moneyText(output.openExpenseInCents)}`);
  if (output.openIncomeInCents) parts.push(`a receber ${moneyText(output.openIncomeInCents)}`);
  return parts.join(" · ");
}

function idsOf(list: unknown): string[] {
  return (list as Array<{ id: string }>).slice(0, MOST_CARDS).map(({ id }) => id);
}

function undoOf(name: string, output: Record<string, unknown>): UndoStep | null {
  const id = String(output.id);
  const before = output.before as Record<string, unknown> | null | undefined;
  if (name === "create_task") return { kind: "remove-task", id };
  if (name === "create_milestone") return { kind: "remove-milestone", id };
  if (name === "close_task" && output.changed) return { kind: "reopen-task", id };
  if (name === "close_milestone" && output.changed) return { kind: "reopen-milestone", id };
  if (name === "edit_task" && before) return { kind: "restore-task", id, before };
  if (name === "edit_milestone" && before) return { kind: "restore-milestone", id, before };
  return null;
}

function serviceApproval(
  input: ServiceInput,
  messages: readonly UIMessage[],
  { approvalId, key }: { approvalId: string; key: string },
): ChatEntry {
  const question = `${serviceTitle(input)}?`;
  const title = targetName(input, messages);
  return { kind: "approval", key, approvalId, question, targetId: "", title };
}

/** `email-not-allowed`, `calendar-not-connected` e parecidos. */
const needsConnection = (error: unknown) => /-not-(allowed|connected)$/.test(String(error ?? ""));

function entryOfTool(
  part: ToolPart,
  key: string,
  messages: readonly UIMessage[],
): ChatEntry | null {
  const name = part.type.replace(/^tool-/, "");
  const { state, output, input, approval } = part;
  if (state === "approval-requested" && approval) {
    if (name === "use_service") {
      return serviceApproval(input as ServiceInput, messages, { approvalId: approval.id, key });
    }
    const isTask = name === "delete_task";
    return {
      kind: "approval",
      key,
      approvalId: approval.id,
      question: isTask ? "Apagar esta tarefa?" : "Apagar este milestone?",
      targetId: String(isTask ? input?.taskId : input?.milestoneId),
      title: null,
    };
  }
  if (state === "output-denied") return { kind: "note", key, text: "Não apaguei." };
  if (needsConnection(output?.error)) return { kind: "profile-shortcut", key };
  if (state !== "output-available" || !output || output.error) return null;
  if (name === "use_service") {
    // O que veio ou mudou ela diz em texto; o apagado fica anotado, como o resto.
    const request = (input ?? {}) as ServiceInput;
    if (output.problems || !isDeletion(request.action ?? "")) return null;
    return { kind: "note", key, text: `Apaguei ${targetName(request, messages)}.` };
  }
  if (name === "propose_automation") {
    // Faltando algo, ela pergunta em texto.
    if (!output.planId) return null;
    const proposal = output as unknown as FlowProposal;
    return { kind: "plan", key, isLatest: false, ...proposal };
  }
  if (name === "list_tasks") {
    return { kind: "tasks", key, ids: idsOf(output.tasks), summary: listSummary(output) };
  }
  if (name === "list_milestones") {
    return { kind: "milestones", key, ids: idsOf(output.milestones) };
  }
  if (name.startsWith("delete_")) {
    return { kind: "note", key, text: `Apaguei ${output.title ?? "o item"}.` };
  }
  if (name.endsWith("_task")) {
    return { kind: "tasks", key, ids: [String(output.id)], summary: null };
  }
  return { kind: "milestones", key, ids: [String(output.id)] };
}

const STEP_LABELS: Record<string, string> = {
  create_task: "Criar a tarefa",
  list_tasks: "Procurar nas tarefas",
  edit_task: "Mudar a tarefa",
  close_task: "Concluir a tarefa",
  delete_task: "Apagar a tarefa",
  create_milestone: "Criar o milestone",
  list_milestones: "Ver os milestones",
  edit_milestone: "Mudar o milestone",
  close_milestone: "Concluir o milestone",
  delete_milestone: "Apagar o milestone",
  propose_automation: "Montar a automação",
};

const nameOf = (part: ToolPart) => part.type.replace(/^tool-/, "");

function stateOfStep(part: ToolPart, isLive: boolean): StepState {
  // Recusada pela pessoa também não foi feita.
  if (part.state === "output-error" || part.state === "output-denied" || part.output?.error) {
    return "failed";
  }
  if (part.state === "output-available") return "done";
  // Parada à espera do ok, ou de uma resposta que foi interrompida.
  if (!isLive || part.state === "approval-requested") return "next";
  return "now";
}

/** O que a etapa faz e o nome do que está sendo criado, quando o pedido já chegou. */
function stepText(part: ToolPart): { label: string; name?: string } {
  if (nameOf(part) === "use_service") {
    return { label: serviceTitle(part.input as ServiceInput | undefined) };
  }
  const label = STEP_LABELS[nameOf(part)] ?? "Executar";
  const title = nameOf(part).startsWith("create_") ? part.input?.title : undefined;
  return typeof title === "string" ? { label, name: title } : { label };
}

/**
 * As etapas de uma resposta: entender, cada tool e escrever. Sem tool, só há o que mostrar enquanto a
 * resposta não vem.
 */
function stepsOf(tools: readonly ToolPart[], hasText: boolean, isLive: boolean): Step[] {
  if (tools.length === 0 && (hasText || !isLive)) return [];
  const understood = tools.length > 0 || hasText;
  const steps: Step[] = [
    { id: "understand", label: "Entender o pedido", state: understood ? "done" : "now" },
    ...tools.map((part, index) => ({
      id: `tool-${index}`,
      ...stepText(part),
      state: stateOfStep(part, isLive),
    })),
  ];
  const isWorking = steps.some((step) => step.state === "now");
  if (tools.length > 0 && (hasText || isLive)) {
    const state = hasText && !isLive ? "done" : isWorking ? "next" : "now";
    steps.push({ id: "reply", label: "Escrever a resposta", state });
  }
  return steps;
}

/** O que uma mensagem mostra, na ordem das partes dela. */
function entriesOfMessage(
  message: UIMessage,
  { isLive, turn, messages }: { isLive: boolean; turn: string; messages: readonly UIMessage[] },
) {
  const entries: ChatEntry[] = [];
  const steps: UndoStep[] = [];
  const tools: ToolPart[] = [];
  let endsWithText = false;
  message.parts.forEach((part, index) => {
    const key = `${message.id}-${index}`;
    if (part.type === "text") {
      const { text } = part;
      if (text.trim() === "") return;
      const mine = message.role === "user";
      entries.push({ kind: "bubble", key, messageId: message.id, mine, text });
      endsWithText = true;
      return;
    }
    // A caixa de tarefas de um aviso.
    if (part.type === "data-tasks") {
      const { tasks } = (part as { data: NoticeTasks }).data;
      entries.push({ kind: "tasks", key, ids: idsOf(tasks), summary: null });
      return;
    }
    if (!part.type.startsWith("tool-")) return;
    const tool = part as unknown as ToolPart;
    tools.push(tool);
    endsWithText = false;
    const entry = entryOfTool(tool, key, messages);
    if (entry !== null) entries.push(entry);
    if (tool.state === "output-available" && tool.output && !tool.output.error) {
      const step = undoOf(nameOf(tool), tool.output);
      if (step !== null) steps.push(step);
    }
  });
  if (message.role === "user") return { entries, undo: steps };

  const hasText = entries.some((entry) => entry.kind === "bubble");
  const progress = stepsOf(tools, hasText, isLive);
  if (progress.length > 0) {
    entries.unshift({ kind: "steps", key: `${turn}-steps`, steps: progress });
  }
  if (isLive && !endsWithText) entries.push({ kind: "typing", key: `${turn}-typing` });
  return { entries, undo: steps };
}

/** Entre o pedido e a primeira parte da resposta. */
const waiting = (turn: string): ChatEntry[] => [
  { kind: "steps", key: `${turn}-steps`, steps: stepsOf([], false, true) },
  { kind: "typing", key: `${turn}-typing` },
];

/**
 * O nome das etapas e dos pontinhos é o do pedido que os gerou: assim eles continuam os mesmos na tela
 * quando a resposta chega, sem surgir de novo.
 */
function turnOf(messages: readonly UIMessage[], position: number): string {
  const asked = messages[position - 1];
  return asked?.role === "user" ? asked.id : (messages[position]?.id ?? "");
}

/** Um plano corrigido substitui o anterior: só o último tem os botões. */
function withLatestPlan(entries: ChatEntry[]): ChatEntry[] {
  const latest = entries.findLast((entry) => entry.kind === "plan");
  return entries.map((entry) => (entry === latest ? { ...entry, isLatest: true } : entry));
}

/** Só a última resposta pode ser desfeita: voltar uma antiga passaria por cima do que veio depois. */
function toEntries(messages: readonly UIMessage[], isAnswering = false): ChatEntry[] {
  const last = messages.length - 1;
  const entries = messages.flatMap((message, position) => {
    const isLast = position === last;
    const turn = turnOf(messages, position);
    const isLive = isLast && isAnswering;
    const shown = entriesOfMessage(message, { isLive, turn, messages });
    if (isLast && shown.undo.length > 0 && !isAnswering) {
      shown.entries.push({ kind: "undo", key: `${message.id}-undo`, steps: shown.undo });
    }
    return shown.entries;
  });
  const asked = messages[last];
  const hasNoReplyYet = isAnswering && asked?.role === "user";
  const shown = withLatestPlan(entries);
  return hasNoReplyYet ? [...shown, ...waiting(asked.id)] : shown;
}

/**
 * A conversa com o que a pessoa mandou e ainda espera a vez: o balão dela aparece na hora. Enquanto há
 * uma resposta chegando, o que espera fica embaixo dela.
 */
function toLiveEntries(
  messages: readonly UIMessage[],
  queued: readonly UIMessage[],
  isAnswering: boolean,
): ChatEntry[] {
  if (isAnswering) return [...toEntries(messages, true), ...toEntries(queued)];
  return toEntries([...messages, ...queued], queued.length > 0);
}

/** Um dia que já passou: não há o que desfazer nem o que aprovar. */
function toPastEntries(messages: readonly UIMessage[]): ChatEntry[] {
  return toEntries(messages)
    .filter((entry) => entry.kind !== "undo" && entry.kind !== "approval")
    .map((entry) => (entry.kind === "plan" ? { ...entry, isLatest: false } : entry));
}

/** O que o Orchestrator precisa saber da última resposta. */
function toReply(message: UIMessage | undefined): (Reply & { hasText: boolean }) | null {
  if (message?.role !== "assistant") return null;
  const reactions = message.parts.flatMap((part) =>
    part.type === "data-emotions" ? (part as { data: ReactionName[] }).data : [],
  );
  const hasText = message.parts.some((part) => part.type === "text" && part.text !== "");
  return { id: message.id, reactions, hasText };
}

export const chatPageMapper = { toEntries, toLiveEntries, toPastEntries, toReply };
