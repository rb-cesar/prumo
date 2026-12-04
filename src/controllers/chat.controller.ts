/*
 * Os hooks do chat: pedem ao service e deixam as consultas em dia.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";
import type { PlanContext } from "../services/card-alerts.service";
import type { ChatPlan, ChatService, ConfirmedPlan } from "../services/chat.service";
import { taskKeys } from "./task.controller";
import { transactionKeys } from "./transaction.controller";

type PlanInReview = { plan: ChatPlan; context: PlanContext };

export function useAskController(chatService: ChatService) {
  return useMutation({
    mutationFn: ({ phrase, envelopeNames }: { phrase: string; envelopeNames: string[] }) =>
      chatService.ask(phrase, envelopeNames),
  });
}

export function useConfirmPlanController(chatService: ChatService) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ plan, context }: PlanInReview) =>
      handleError<ConfirmedPlan | null, string>(() => chatService.confirm(plan, context)),
    // Os gastos são gravados antes das tarefas: mesmo uma falha no meio muda o que há para ler.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
        queryClient.invalidateQueries({ queryKey: taskKeys.all }),
      ]),
  });
}

export function useCancelPlanController(chatService: ChatService) {
  return useMutation({
    mutationFn: async ({ plan, context }: PlanInReview) => chatService.cancel(plan, context),
  });
}
