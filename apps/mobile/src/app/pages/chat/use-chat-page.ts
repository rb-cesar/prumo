import type { ChatMode, PlanDrafterEngine } from "@prumo/shared/schemas/chat.schema";
import { useState } from "react";
import { expenseCardMapper } from "@/app/pages/chat/components/expense-card";
import { savedNoticeMapper } from "@/app/pages/chat/components/saved-notice";
import { sessionListMapper } from "@/app/pages/chat/components/session-list";
import { taskCardMapper } from "@/app/pages/chat/components/task-card";
import { failureMapper } from "@/app/shared/failure.mapper";
import { type ChatOutcome, useChatQueries } from "@/queries/chat.queries";
import { type CardEdit, useChatStore } from "@/stores/chat.store";
import { chatPageMapper } from "./chat-page.mapper";

const ENGINE_LABELS: Record<PlanDrafterEngine, string> = {
  rules: "Motor provisório: só frases simples de gasto",
  "trained-model": "IA em teste",
};

type Notice = { text: string; tone: "neg" | "near" };

/** O que se diz sobre o último pedido; vale só para a conversa em que ele foi feito. */
type Feedback = {
  sessionId: string;
  notice: Notice | null;
  saved: Awaited<ReturnType<ReturnType<typeof useChatQueries>["confirm"]>>["saved"];
};

const CANNOT_CHANGE_PLAN: Notice = {
  text: 'Não entendi como um gasto ou uma tarefa nova, e ainda não sei corrigir conversando. Para mudar um cartão, toque em "Ajustar".',
  tone: "neg",
};

const ANSWERED_BY_RULES: Notice = {
  text: "A IA não respondeu: esta frase foi lida pelas regras simples.",
  tone: "near",
};

export function useChatPage() {
  const chat = useChatQueries();
  const sessionId = useChatStore((store) => store.sessionId);
  const text = useChatStore((store) => store.text);
  const edits = useChatStore((store) => store.edits);
  const outgoing = useChatStore((store) => store.outgoing[store.sessionId] ?? null);
  const [isListOpen, setIsListOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const current = feedback?.sessionId === sessionId ? feedback : null;
  const isSending = outgoing?.status === "sending";
  const status = chat.hasBoardFailed
    ? "error"
    : chat.sessionsStatus === "pending"
      ? "loading"
      : chat.sessionsStatus;

  const show = (notice: Notice | null, saved: Feedback["saved"] = null) =>
    setFeedback({ sessionId, notice, saved });

  function report(outcome: ChatOutcome) {
    if (!outcome.ok) show({ text: failureMapper.toText(outcome.reason), tone: "neg" });
  }

  async function send(phrase: string, sentMode: ChatMode, requestId?: string) {
    if (phrase === "" || isSending) return;
    show(null);
    if (sentMode !== "create") return chat.lookup(sentMode, phrase, requestId);
    const response = await chat.send(phrase, requestId);
    if (response === null) return;
    if (response.notice === "cannot-change-plan") return show(CANNOT_CHANGE_PLAN);
    if (chat.engine === "trained-model" && response.engine === "rules") show(ANSWERED_BY_RULES);
  }

  function buildView() {
    const { board } = chat;
    const saved = current?.saved ?? null;
    const summary = chatPageMapper.toPlanSummary(board);
    const bubbles = chatPageMapper.toBubbles({
      requests: chat.requests,
      plan: chat.plan,
      outgoing,
      justSavedIds: saved?.requestIds ?? [],
    });
    return {
      ...summary,
      engineLabel: ENGINE_LABELS[chat.engine ?? "rules"],
      isEmpty: bubbles.length === 0 && saved === null,
      bubbles,
      expenseCards: expenseCardMapper.toViews(board?.expenses ?? [], edits),
      taskCards: taskCardMapper.toViews(board?.tasks ?? [], board?.today ?? "", edits),
      canConfirm: summary.canConfirm && !isSaving && !isSending,
      saved: saved === null ? null : savedNoticeMapper.toView(saved),
      notice: current?.notice ?? null,
      sessions: sessionListMapper.toViews(chat.sessions, sessionId),
    };
  }

  return {
    state: { status, isListOpen, isSending, text },
    view: status === "ready" ? buildView() : null,
    controls: {
      write: (value: string) => useChatStore.getState().write(value),
      openList: () => setIsListOpen(true),
      closeList: () => setIsListOpen(false),
      openSession(id: string) {
        useChatStore.getState().openSession(id);
        setIsListOpen(false);
      },
      startSession() {
        useChatStore.getState().startSession();
        setIsListOpen(false);
      },
      reload: chat.reload,
    },
    actions: {
      send(example?: string) {
        // Lido na hora: o que acabou de ser transcrito ainda não chegou à tela.
        const phrase = example ?? useChatStore.getState().text;
        const trimmed = phrase.trim();
        if (trimmed === "" || isSending) return;
        // A caixa fica limpa na hora; a frase já está no balão.
        if (example === undefined) useChatStore.getState().write("");
        // O que fazer com a frase quem diz é a API: "apaga o dentista" volta como busca.
        void send(trimmed, "create");
      },
      retry() {
        if (outgoing === null) return;
        void send(outgoing.phrase, outgoing.mode, outgoing.requestId);
      },
      stop: () => outgoing?.stop(),
      toggleExpense: (cardId: string) => void chat.toggle("toggle-expense", cardId).then(report),
      toggleTask: (cardId: string) => void chat.toggle("toggle-task", cardId).then(report),
      changeCard: (cardId: string, change: CardEdit) =>
        void chat.change(cardId, change).then(report),
      async confirm() {
        if (isSaving) return;
        setIsSaving(true);
        const { outcome, saved } = await chat.confirm();
        setIsSaving(false);
        if (saved !== null) return show(null, saved);
        report(outcome);
      },
      cancel() {
        setFeedback(null);
        chat.cancel();
      },
    },
  };
}
