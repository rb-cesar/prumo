/* A conversa como a tela mostra: balões, cartões do que mudou, o pedido de ok e o Desfazer. */

import { Money } from "@prumo/shared/helpers/money";
import type { UIMessage } from "ai";

/** Como voltar atrás no que uma tool fez, pelas mesmas rotas das telas. */
export type UndoStep =
  | { kind: "remove-task" | "reopen-task" | "remove-milestone" | "reopen-milestone"; id: string }
  | { kind: "restore-task"; id: string; before: Record<string, unknown> }
  | { kind: "restore-milestone"; id: string; before: Record<string, unknown> };

export type ChatEntry =
  | { kind: "bubble"; key: string; mine: boolean; text: string }
  | { kind: "tasks"; key: string; ids: string[]; summary: string | null }
  | { kind: "milestones"; key: string; ids: string[] }
  | { kind: "approval"; key: string; approvalId: string; question: string; targetId: string }
  | { kind: "note"; key: string; text: string }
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

function entryOfTool(part: ToolPart, key: string): ChatEntry | null {
  const name = part.type.replace(/^tool-/, "");
  const { state, output, input, approval } = part;
  if (state === "approval-requested" && approval) {
    const isTask = name === "delete_task";
    return {
      kind: "approval",
      key,
      approvalId: approval.id,
      question: isTask ? "Apagar esta tarefa?" : "Apagar este milestone?",
      targetId: String(isTask ? input?.taskId : input?.milestoneId),
    };
  }
  if (state === "output-denied") return { kind: "note", key, text: "Não apaguei." };
  if (state !== "output-available" || !output || output.error) return null;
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

/** Só a última resposta pode ser desfeita: voltar uma antiga passaria por cima do que veio depois. */
function toEntries(messages: readonly UIMessage[]): ChatEntry[] {
  return messages.flatMap((message, position) => {
    const entries: ChatEntry[] = [];
    const steps: UndoStep[] = [];
    message.parts.forEach((part, index) => {
      const key = `${message.id}-${index}`;
      if (part.type === "text" && part.text.trim() !== "") {
        entries.push({ kind: "bubble", key, mine: message.role === "user", text: part.text });
        return;
      }
      if (!part.type.startsWith("tool-")) return;
      const tool = part as unknown as ToolPart;
      const entry = entryOfTool(tool, key);
      if (entry !== null) entries.push(entry);
      if (tool.state === "output-available" && tool.output && !tool.output.error) {
        const step = undoOf(tool.type.replace(/^tool-/, ""), tool.output);
        if (step !== null) steps.push(step);
      }
    });
    if (position === messages.length - 1 && steps.length > 0) {
      entries.push({ kind: "undo", key: `${message.id}-undo`, steps });
    }
    return entries;
  });
}

export const chatPageMapper = { toEntries };
