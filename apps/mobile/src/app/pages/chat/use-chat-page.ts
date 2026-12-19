import { Money } from "@prumo/shared/helpers/money";
import { expenseCardViews } from "@/app/pages/chat/components/expense-card";
import { savedView } from "@/app/pages/chat/components/saved-notice";
import { taskCardViews } from "@/app/pages/chat/components/task-card";
import { type ChatBoard, type ChatNotice, useChatController } from "@/controllers/chat.controller";
import type { PlanDrafterEngine } from "@/schemas/chat-request.schema";

const ENGINE_LABELS: Record<PlanDrafterEngine, string> = {
  rules: "Motor provisório: só frases simples de gasto",
  "trained-model": "IA em teste: modelo treinado",
};

const NOTICE_TEXTS: Record<ChatNotice, string> = {
  "drafter-failed": "Não consegui montar o plano. Nada foi gravado; tente de novo.",
  "cannot-change-plan":
    'Não entendi como um gasto ou uma tarefa nova, e ainda não sei corrigir conversando. Para mudar um cartão, toque em "Ajustar".',
  "not-saved": "Não foi possível gravar. Nada foi gravado.",
};

const replyTimeText = (seconds: number) =>
  `IA em teste · respondeu em ${seconds.toFixed(1).replace(".", ",")} s`;

export function useChatPage() {
  const chat = useChatController();

  function buildView(board: ChatBoard) {
    const { notice, saved } = chat;
    const { phrases, unsupportedPieces, cardCount, markedCount } = board;
    const hasPlan = cardCount > 0;
    const usesTrainedModel = chat.engine === "trained-model";
    // O motivo só ajuda no teste do modelo.
    const failureReason = usesTrainedModel ? chat.failureReason : null;
    const leftOutAmounts = board.amountsLeftOut.map((amount) => Money.ofCents(amount).format());
    return {
      engineLabel: ENGINE_LABELS[chat.engine],
      isEmpty: phrases.length === 0 && saved === null,
      /** O que a pessoa escreveu e que está no plano (ou ficou sem resposta). */
      phrases,
      cards: expenseCardViews(board.expenses),
      taskCards: taskCardViews(board.tasks, board.today),
      cardCount,
      hasPlan,
      envelopeOptions: board.envelopes.map(({ id, name }) => ({ id, name })),
      didNotUnderstand: !hasPlan && unsupportedPieces.length > 0,
      /** Trechos que o motor não sabe fazer. */
      unsupportedPieces,
      /** Valores ditos que não entraram em cartão nenhum; `null` quando entraram todos. */
      leftOutText: leftOutAmounts.length === 0 ? null : leftOutAmounts.join(", "),
      confirmText: markedCount > 0 ? `Confirmar ${markedCount} de ${cardCount}` : "Nada marcado",
      canConfirm: markedCount > 0 && !chat.isSaving,
      saved: saved === null ? null : savedView(saved),
      isReadingPhrase: usesTrainedModel && chat.isReading,
      /** Quanto o modelo levou na última resposta. */
      replyTimeText:
        usesTrainedModel && !chat.isReading && chat.lastReplySeconds !== null
          ? replyTimeText(chat.lastReplySeconds)
          : null,
      noticeText:
        notice === null
          ? null
          : `${NOTICE_TEXTS[notice]}${failureReason === null ? "" : ` Motivo (teste): ${failureReason}`}`,
      isBusy: chat.isReading || chat.isSaving,
    };
  }

  return {
    state: { status: chat.status },
    /** `null` enquanto carrega ou se não carregou. */
    view: chat.board === null ? null : buildView(chat.board),
    actions: {
      send: chat.send,
      toggleCard: chat.toggleExpense,
      changeCard: chat.changeExpense,
      toggleTaskCard: chat.toggleTask,
      changeTaskCard: chat.changeTask,
      confirm: chat.confirm,
      cancel: chat.cancel,
    },
  };
}
