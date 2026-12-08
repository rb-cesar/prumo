import { useState } from "react";
import { expenseCardViews } from "@/app/pages/chat/components/expense-card";
import { type SavedView, savedView } from "@/app/pages/chat/components/saved-notice";
import { taskCardViews } from "@/app/pages/chat/components/task-card";
import { useServicesController } from "@/controllers/_controller.context";
import {
  useAskController,
  useCancelPlanController,
  useConfirmPlanController,
} from "@/controllers/chat.controller";
import { useFinanceSnapshotController } from "@/controllers/transaction.controller";
import { Money } from "@/helpers/money";
import type { PlanDrafterEngine } from "@/schemas/chat-request.schema";
import type { ExpenseCardChange } from "@/schemas/expense-plan.schema";
import type { TaskCardChange } from "@/schemas/task-plan.schema";
import type { PlanContext } from "@/services/card-alerts.service";
import type { ChatPlan } from "@/services/chat.service";

/** Por que o último pedido não deu certo. */
type ChatNotice = "drafter-failed" | "cannot-change-plan" | "not-saved";

/** O que está na tela: o plano em conferência e o que se diz sobre o último pedido. */
type Conversation = { plan: ChatPlan; notice: ChatNotice | null; saved: SavedView | null };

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
  const services = useServicesController();
  const { chatService, clock } = services;
  const emptyConversation: Conversation = {
    plan: chatService.emptyPlan(),
    notice: null,
    saved: null,
  };
  const [conversation, setConversation] = useState<Conversation>(emptyConversation);
  const [lastReplySeconds, setLastReplySeconds] = useState<number | null>(null);
  const financeQuery = useFinanceSnapshotController(services);
  const ask = useAskController(chatService);
  const confirmPlan = useConfirmPlanController(chatService);
  const cancelPlan = useCancelPlanController(chatService);
  const today = clock.today();

  const context: PlanContext | null =
    financeQuery.data === undefined ? null : { ...financeQuery.data, today };
  const currentPlan =
    context === null ? conversation.plan : chatService.settledWith(conversation.plan, context);

  const showNotice = (notice: ChatNotice) => setConversation((current) => ({ ...current, notice }));

  const changePlan = (change: (plan: ChatPlan) => ChatPlan) =>
    setConversation((current) => ({ ...current, plan: change(current.plan) }));

  const status = financeQuery.isError ? "error" : context === null ? "loading" : "ready";

  function buildView(planContext: PlanContext) {
    const { notice, saved } = conversation;
    const { phrases, unsupportedPieces } = currentPlan;
    // Gastos e tarefas juntos.
    const cardCount = chatService.cardCount(currentPlan);
    const markedCount = chatService.markedCount(currentPlan);
    const hasPlan = cardCount > 0;
    const usesTrainedModel = chatService.engine === "trained-model";
    // O motivo só ajuda no teste do modelo.
    const failureReason = usesTrainedModel ? (ask.error?.message ?? null) : null;
    const leftOutAmounts = chatService
      .amountsLeftOut(currentPlan)
      .map((amount) => Money.ofCents(amount).format());
    return {
      engineLabel: ENGINE_LABELS[chatService.engine],
      isEmpty: phrases.length === 0 && saved === null,
      /** O que a pessoa escreveu e que está no plano (ou ficou sem resposta). */
      phrases,
      cards: expenseCardViews(currentPlan.expenses, planContext),
      taskCards: taskCardViews(currentPlan.tasks, today),
      cardCount,
      hasPlan,
      envelopeOptions: planContext.envelopes.map(({ id, name }) => ({ id, name })),
      didNotUnderstand: !hasPlan && unsupportedPieces.length > 0,
      /** Trechos que o motor não sabe fazer. */
      unsupportedPieces,
      /** Valores ditos que não entraram em cartão nenhum; `null` quando entraram todos. */
      leftOutText: leftOutAmounts.length === 0 ? null : leftOutAmounts.join(", "),
      confirmText: markedCount > 0 ? `Confirmar ${markedCount} de ${cardCount}` : "Nada marcado",
      canConfirm: markedCount > 0 && !confirmPlan.isPending,
      saved,
      isReadingPhrase: usesTrainedModel && ask.isPending,
      /** Quanto o modelo levou na última resposta. */
      replyTimeText:
        usesTrainedModel && !ask.isPending && lastReplySeconds !== null
          ? replyTimeText(lastReplySeconds)
          : null,
      noticeText:
        notice === null
          ? null
          : `${NOTICE_TEXTS[notice]}${failureReason === null ? "" : ` Motivo (teste): ${failureReason}`}`,
      isBusy: ask.isPending || confirmPlan.isPending,
    };
  }

  return {
    state: { status },
    /** `null` enquanto carrega ou se não carregou. */
    view: status === "ready" && context !== null ? buildView(context) : null,
    actions: {
      /** `true` quando o texto foi recebido e a caixa pode ser limpa. */
      async send(text: string): Promise<boolean> {
        const phrase = text.trim();
        if (phrase === "" || context === null || ask.isPending) return false;
        const envelopeNames = context.envelopes.map((envelope) => envelope.name);
        try {
          const { reply, seconds } = await ask.mutateAsync({ phrase, envelopeNames });
          setLastReplySeconds(seconds);
          if (reply === null) {
            showNotice("drafter-failed");
            return false;
          }
          setConversation((current) => {
            const plan = chatService.receive(current.plan, reply, context);
            if (plan === null) return { ...current, notice: "cannot-change-plan" };
            return { plan, notice: null, saved: null };
          });
          return true;
        } catch (error) {
          console.error(error);
          showNotice("drafter-failed");
          return false;
        }
      },
      toggleCard(cardId: string): void {
        if (context === null) return;
        changePlan((plan) => chatService.toggleExpense(plan, cardId, context));
      },
      changeCard(cardId: string, change: ExpenseCardChange): void {
        if (context === null) return;
        changePlan((plan) => chatService.changeExpense(plan, cardId, change, context));
      },
      toggleTaskCard(cardId: string): void {
        changePlan((plan) => chatService.toggleTask(plan, cardId));
      },
      changeTaskCard(cardId: string, change: TaskCardChange): void {
        changePlan((plan) => chatService.changeTask(plan, cardId, change));
      },
      async confirm(): Promise<void> {
        if (context === null || confirmPlan.isPending) return;
        try {
          const outcome = await confirmPlan.mutateAsync({ plan: currentPlan, context });
          if (!outcome.ok) return showNotice("not-saved");
          if (outcome.data === null) return;
          setConversation({ ...emptyConversation, saved: savedView(outcome.data) });
        } catch (error) {
          console.error(error);
          showNotice("not-saved");
        }
      },
      cancel(): void {
        if (context !== null) cancelPlan.mutate({ plan: currentPlan, context });
        setConversation(emptyConversation);
      },
    },
  };
}
