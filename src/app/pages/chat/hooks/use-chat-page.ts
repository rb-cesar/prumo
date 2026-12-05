import { useState } from "react";
import {
  useAskController,
  useCancelPlanController,
  useConfirmPlanController,
} from "../../../../controllers/chat.controller";
import {
  type FinanceServices,
  useFinanceSnapshotController,
} from "../../../../controllers/transaction.controller";
import { Money } from "../../../../helpers/money";
import type { Clock } from "../../../../infra/clock";
import type { PlanDrafterEngine } from "../../../../schemas/chat-request.schema";
import type { ExpenseCardChange } from "../../../../schemas/expense-plan.schema";
import type { TaskCardChange } from "../../../../schemas/task-plan.schema";
import type { PlanContext } from "../../../../services/card-alerts.service";
import type { ChatPlan, ChatService } from "../../../../services/chat.service";
import { ExpenseCards, type ExpenseCardView } from "../views/expense-cards";
import { SavedSummary, type SavedView } from "../views/saved-summary";
import { TaskCards, type TaskCardView } from "../views/task-cards";

export type ChatPageDeps = FinanceServices & { chatService: ChatService; clock: Clock };

/** Por que o último pedido não deu certo. */
export type ChatNotice = "drafter-failed" | "cannot-change-plan" | "not-saved";

export type ChatScreenState =
  | { status: "loading" }
  | { status: "error"; reason: "data-unavailable" }
  | {
      status: "ready";
      /** O que a pessoa escreveu e que está no plano (ou ficou sem resposta). */
      phrases: string[];
      cards: ExpenseCardView[];
      taskCards: TaskCardView[];
      /** Gastos e tarefas juntos. */
      cardCount: number;
      envelopeOptions: Array<{ id: string; name: string }>;
      /** Trechos que o motor não sabe fazer. */
      unsupportedPieces: string[];
      /** Valores ditos que não entraram em cartão nenhum. */
      leftOutAmountTexts: string[];
      markedCount: number;
      notice: ChatNotice | null;
      saved: SavedView | null;
      engine: PlanDrafterEngine;
      /** Quanto o motor levou na última resposta, em segundos. */
      lastReplySeconds: number | null;
      /** Por que o motor falhou, quando falhou. Só ajuda no teste do modelo. */
      drafterFailureReason: string | null;
      isDrafting: boolean;
      isSaving: boolean;
    };

/** O que está na tela: o plano em conferência e o que se diz sobre o último pedido. */
type Conversation = { plan: ChatPlan; notice: ChatNotice | null; saved: SavedView | null };

export function useChatPage({
  chatService,
  transactionService,
  envelopeService,
  openingBalanceService,
  clock,
}: ChatPageDeps) {
  const financeServices = { transactionService, envelopeService, openingBalanceService };
  const emptyConversation: Conversation = {
    plan: chatService.emptyPlan(),
    notice: null,
    saved: null,
  };
  const [conversation, setConversation] = useState<Conversation>(emptyConversation);
  const [lastReplySeconds, setLastReplySeconds] = useState<number | null>(null);
  const financeQuery = useFinanceSnapshotController(financeServices);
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

  const state: ChatScreenState = (() => {
    if (financeQuery.isError) return { status: "error", reason: "data-unavailable" } as const;
    if (context === null) return { status: "loading" } as const;
    return {
      status: "ready",
      phrases: currentPlan.phrases,
      cards: new ExpenseCards(currentPlan.expenses).toViews(context),
      taskCards: new TaskCards(currentPlan.tasks).toViews(today),
      cardCount: chatService.cardCount(currentPlan),
      envelopeOptions: context.envelopes.map(({ id, name }) => ({ id, name })),
      unsupportedPieces: currentPlan.unsupportedPieces,
      leftOutAmountTexts: chatService
        .amountsLeftOut(currentPlan)
        .map((amount) => Money.ofCents(amount).format()),
      markedCount: chatService.markedCount(currentPlan),
      notice: conversation.notice,
      saved: conversation.saved,
      engine: chatService.engine,
      lastReplySeconds: ask.isPending ? null : lastReplySeconds,
      drafterFailureReason: ask.error?.message ?? null,
      isDrafting: ask.isPending,
      isSaving: confirmPlan.isPending,
    } as const;
  })();

  return {
    state,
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
          setConversation({ ...emptyConversation, saved: new SavedSummary(outcome.data).toView() });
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
