/*
 * O chat: a conversa com a IA, o plano em conferência e a confirmação.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { handleError } from "../helpers/handle-error";
import { SystemClock } from "../infra/system-clock";
import type { ExpenseCardChange } from "../schemas/expense-plan.schema";
import type { TaskCardChange } from "../schemas/task-plan.schema";
import type { PlanContext } from "../services/card-alerts.service";
import { type ChatPlan, ChatService, type ConfirmedPlan } from "../services/chat.service";
import { LedgerService } from "../services/ledger.service";
import { financeSettingsQuery } from "./finance.controller";
import { taskKeys, tasksQuery } from "./task.controller";

export type { AttentionAlert, BlockingAlert } from "../services/card-alerts.service";
export type { ChatBoard, ConfirmedPlan } from "../services/chat.service";
export type { EvaluatedCard } from "../services/expense-plan.service";
export type { EvaluatedTaskCard } from "../services/task-plan.service";

/** Uma instância só: o modelo carregado mora no motor do chat. */
const chatService = new ChatService();
const ledgerService = new LedgerService();
const clock = new SystemClock();

/** Por que o último pedido não deu certo. */
export type ChatNotice = "drafter-failed" | "cannot-change-plan" | "not-saved";

/** O plano em conferência e o que se diz sobre o último pedido. */
type Conversation = { plan: ChatPlan; notice: ChatNotice | null; saved: ConfirmedPlan | null };

const emptyConversation: Conversation = {
  plan: chatService.emptyPlan(),
  notice: null,
  saved: null,
};

export function useChatController() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery(financeSettingsQuery());
  const savedTasksQuery = useQuery(tasksQuery());
  const [conversation, setConversation] = useState<Conversation>(emptyConversation);
  const [lastReplySeconds, setLastReplySeconds] = useState<number | null>(null);

  const ask = useMutation({
    mutationFn: ({ phrase, envelopeNames }: { phrase: string; envelopeNames: string[] }) =>
      chatService.ask(phrase, envelopeNames),
  });
  const confirmPlan = useMutation({
    mutationFn: ({ plan, context }: { plan: ChatPlan; context: PlanContext }) =>
      handleError<ConfirmedPlan | null, string>(() => chatService.confirm(plan, context)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: taskKeys.all }),
  });

  const context: PlanContext | null =
    settingsQuery.data === undefined || savedTasksQuery.data === undefined
      ? null
      : {
          ...settingsQuery.data,
          entries: ledgerService.entriesOf(savedTasksQuery.data),
          today: clock.today(),
        };
  const currentPlan =
    context === null ? conversation.plan : chatService.settledWith(conversation.plan, context);
  const status =
    settingsQuery.isError || savedTasksQuery.isError
      ? "error"
      : context === null
        ? "loading"
        : "ready";

  const showNotice = (notice: ChatNotice) => setConversation((current) => ({ ...current, notice }));

  const changePlan = (change: (plan: ChatPlan) => ChatPlan) =>
    setConversation((current) => ({ ...current, plan: change(current.plan) }));

  return {
    status,
    /** Quem interpreta as frases. */
    engine: chatService.engine,
    /** `null` enquanto carrega ou se não carregou. */
    board:
      status === "ready" && context !== null ? chatService.boardOf(currentPlan, context) : null,
    notice: conversation.notice,
    /** O que a última confirmação gravou. */
    saved: conversation.saved,
    isReading: ask.isPending,
    isSaving: confirmPlan.isPending,
    /** O que o motor disse ao falhar no último pedido. */
    failureReason: ask.error?.message ?? null,
    /** Quanto o motor levou na última resposta. */
    lastReplySeconds,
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
    toggleExpense(cardId: string): void {
      if (context === null) return;
      changePlan((plan) => chatService.toggleExpense(plan, cardId, context));
    },
    changeExpense(cardId: string, change: ExpenseCardChange): void {
      if (context === null) return;
      changePlan((plan) => chatService.changeExpense(plan, cardId, change, context));
    },
    toggleTask(cardId: string): void {
      changePlan((plan) => chatService.toggleTask(plan, cardId));
    },
    changeTask(cardId: string, change: TaskCardChange): void {
      changePlan((plan) => chatService.changeTask(plan, cardId, change));
    },
    async confirm(): Promise<void> {
      if (context === null || confirmPlan.isPending) return;
      try {
        const outcome = await confirmPlan.mutateAsync({ plan: currentPlan, context });
        if (!outcome.ok) return showNotice("not-saved");
        if (outcome.data === null) return;
        setConversation({ ...emptyConversation, saved: outcome.data });
      } catch (error) {
        console.error(error);
        showNotice("not-saved");
      }
    },
    cancel(): void {
      if (context !== null) chatService.cancel(currentPlan, context);
      setConversation(emptyConversation);
    },
  };
}
