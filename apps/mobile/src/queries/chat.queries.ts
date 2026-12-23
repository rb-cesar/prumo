/*
 * O que a tela do chat pede à API (ADR 0011). O plano não confirmado fica no app e vai inteiro a cada
 * pedido.
 */

import { generateId } from "@prumo/shared/helpers/ids";
import type {
  ChatConfirmationResponse,
  ChatLookupMode,
  ChatLookupResponse,
  ChatMessageResponse,
  ChatPlan,
  ChatPlanChange,
  ChatPlanResponse,
  ChatRefusal,
  ChatSessionListResponse,
  ChatSessionResponse,
} from "@prumo/shared/schemas/chat.schema";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";
import { apiClient } from "../infra/api-client";
import { type CardEdit, useChatStore } from "../stores/chat.store";
import { STALE_TIME_IN_MS } from "./_queries.base";
import { AUTOMATION_KEYS } from "./automation-keys";
import { financeKeys } from "./finance.queries";
import { milestoneKeys } from "./milestone.queries";
import { taskKeys } from "./task.queries";

export const chatKeys = {
  sessions: ["chat", "sessions"] as const,
  session: (sessionId: string) => ["chat", "sessions", sessionId] as const,
  board: (plan: ChatPlan | null) => ["chat", "board", plan] as const,
};

const emptyPlan: ChatPlan = {
  requests: [],
  expenses: [],
  tasks: [],
  writtenAmounts: [],
  unsupportedPieces: [],
};

type Reason = ChatRefusal | "api-unavailable" | "invalid-access-key";

export type ChatOutcome = { ok: true } | { ok: false; reason: string };

const succeeded: ChatOutcome = { ok: true };

export function useChatQueries() {
  const queryClient = useQueryClient();
  const sessionId = useChatStore((chat) => chat.sessionId);
  const plan = useChatStore((chat) => chat.plans[chat.sessionId] ?? null);

  const sessionsQuery = useQuery({
    queryKey: chatKeys.sessions,
    queryFn: async (): Promise<ChatSessionListResponse> =>
      (await apiClient.chat.sessions.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });
  const isSaved = sessionsQuery.data?.sessions.some((session) => session.id === sessionId) ?? false;
  const sessionQuery = useQuery({
    queryKey: chatKeys.session(sessionId),
    queryFn: async (): Promise<ChatSessionResponse> =>
      (await apiClient.chat.sessions[":sessionId"].$get({ param: { sessionId } })).json(),
    enabled: isSaved,
    staleTime: STALE_TIME_IN_MS,
  });
  const boardQuery = useQuery({
    queryKey: chatKeys.board(plan),
    queryFn: async (): Promise<ChatPlanResponse> =>
      (await apiClient.chat.plan.check.$post({ json: { plan: plan ?? emptyPlan } })).json(),
    enabled: plan !== null,
    staleTime: STALE_TIME_IN_MS,
    // O que foi gravado em outra tela muda os avisos do plano.
    refetchOnMount: "always",
  });

  // Um pedido de cada vez: cada um parte do plano que o anterior devolveu.
  const queue = useMutation({
    mutationFn: (job: () => Promise<ChatOutcome>) => job(),
    scope: { id: "chat" },
    networkMode: "always",
  });

  const currentPlan = (id: string) => useChatStore.getState().plans[id];

  /** Guarda a resposta, a menos que o plano tenha sido cancelado enquanto ela vinha. */
  function keep(id: string, sentPlan: ChatPlan | undefined, response: ChatPlanResponse) {
    if (currentPlan(id) !== sentPlan) return;
    queryClient.setQueryData(chatKeys.board(response.plan), response);
    useChatStore.getState().setPlan(id, response.plan);
  }

  async function requestChange(id: string, change: ChatPlanChange): Promise<ChatOutcome> {
    const sentPlan = currentPlan(id);
    if (sentPlan === undefined) return succeeded;
    const outcome = await handleError<ChatPlanResponse, Reason>(async () =>
      (await apiClient.chat.plan.change.$post({ json: { plan: sentPlan, change } })).json(),
    );
    if (outcome.ok) keep(id, sentPlan, outcome.data);
    return outcome.ok ? succeeded : outcome;
  }

  /** Manda o que foi digitado nos cartões. Se falhar, fica guardado para a próxima vez. */
  async function applyEdits(id: string): Promise<ChatOutcome> {
    for (;;) {
      const open = currentPlan(id);
      if (open === undefined) return succeeded;
      const { edits, dropEdit } = useChatStore.getState();
      const expense = open.expenses.find((card) => edits[card.id] !== undefined);
      const cardId = expense?.id ?? open.tasks.find((card) => edits[card.id] !== undefined)?.id;
      if (cardId === undefined) return succeeded;
      const edit: CardEdit = edits[cardId] ?? {};
      const type = expense === undefined ? "change-task" : "change-expense";
      const outcome = await requestChange(id, { type, cardId, change: edit });
      if (!outcome.ok) return outcome;
      dropEdit(cardId, edit);
    }
  }

  const invalidate = (...queryKeys: ReadonlyArray<readonly string[]>) =>
    Promise.all(queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));

  return {
    sessionsStatus: sessionsQuery.data !== undefined ? "ready" : sessionsQuery.status,
    hasBoardFailed: plan !== null && boardQuery.data === undefined && boardQuery.isError,
    /** Quem responde quando nada falha. */
    engine: sessionsQuery.data?.engine ?? null,
    sessions: sessionsQuery.data?.sessions ?? [],
    /** As frases já guardadas da conversa aberta. */
    requests: sessionQuery.data?.requests ?? [],
    plan,
    /** O plano conferido; `null` sem plano ou enquanto carrega. */
    board: plan === null ? null : (boardQuery.data?.board ?? null),
    reload: () => {
      void sessionsQuery.refetch();
      if (plan !== null) void boardQuery.refetch();
    },

    /** Envia a frase; devolve quem a interpretou, ou `null` se não deu certo. */
    async send(phrase: string, requestId: string = generateId()) {
      const id = sessionId;
      const controller = new AbortController();
      const outgoing = {
        requestId,
        phrase,
        mode: "create" as const,
        reason: null,
        stop: () => controller.abort(),
      };
      useChatStore.getState().setOutgoing(id, { ...outgoing, status: "sending" });
      let response: ChatMessageResponse | null = null;

      await queue.mutateAsync(async () => {
        const sentPlan = currentPlan(id);
        const outcome = await handleError<ChatMessageResponse, Reason>(async () => {
          const reply = await apiClient.chat.messages.$post(
            { json: { requestId, sessionId: id, phrase, plan: sentPlan ?? emptyPlan } },
            { init: { signal: controller.signal } },
          );
          return reply.json();
        }).catch((error: unknown) => {
          // Parar no meio da resposta interrompe a leitura dela.
          if (!controller.signal.aborted) throw error;
          return { ok: false as const, reason: "api-unavailable" as const };
        });
        const chat = useChatStore.getState();
        if (controller.signal.aborted) {
          chat.dropOutgoing(id);
          if (chat.text === "") chat.write(phrase);
          return succeeded;
        }
        const reason = outcome.ok ? outcome.data.notice : outcome.reason;
        if (!outcome.ok || reason === "drafter-failed") {
          chat.setOutgoing(id, { ...outgoing, status: "failed", reason });
          return succeeded;
        }
        response = outcome.data;
        keep(id, sentPlan, outcome.data);
        chat.setOutgoing(id, { ...outgoing, status: "sent" });
        await invalidate(chatKeys.sessions);
        return succeeded;
      });
      return response as ChatMessageResponse | null;
    },
    /** Procura o que a frase descreve; o pedido fica guardado na conversa. */
    async lookup(mode: ChatLookupMode, phrase: string, requestId: string = generateId()) {
      const id = sessionId;
      const controller = new AbortController();
      const outgoing = { requestId, phrase, mode, reason: null, stop: () => controller.abort() };
      useChatStore.getState().setOutgoing(id, { ...outgoing, status: "sending" });
      await queue.mutateAsync(async () => {
        const outcome = await handleError<ChatLookupResponse, Reason>(async () => {
          const reply = await apiClient.chat.lookups.$post(
            { json: { requestId, sessionId: id, mode, phrase } },
            { init: { signal: controller.signal } },
          );
          return reply.json();
        }).catch((error: unknown) => {
          if (!controller.signal.aborted) throw error;
          return { ok: false as const, reason: "api-unavailable" as const };
        });
        const chat = useChatStore.getState();
        if (controller.signal.aborted) {
          chat.dropOutgoing(id);
          if (chat.text === "") chat.write(phrase);
        } else if (!outcome.ok) {
          chat.setOutgoing(id, { ...outgoing, status: "failed", reason: outcome.reason });
        } else {
          chat.setOutgoing(id, { ...outgoing, status: "sent" });
          await invalidate(chatKeys.sessions);
        }
        return succeeded;
      });
    },
    change(cardId: string, change: CardEdit) {
      const id = sessionId;
      useChatStore.getState().edit(cardId, change);
      return queue.mutateAsync(() => applyEdits(id));
    },
    toggle(type: "toggle-expense" | "toggle-task", cardId: string) {
      const id = sessionId;
      return queue.mutateAsync(async () => {
        const applied = await applyEdits(id);
        return applied.ok ? requestChange(id, { type, cardId }) : applied;
      });
    },
    async confirm() {
      const id = sessionId;
      let saved: (ChatConfirmationResponse & { requestIds: string[] }) | null = null;
      const outcome = await queue.mutateAsync(async () => {
        const applied = await applyEdits(id);
        const sentPlan = currentPlan(id);
        if (!applied.ok || sentPlan === undefined) return applied;
        const result = await handleError<ChatConfirmationResponse, Reason>(async () =>
          (await apiClient.chat.plan.confirm.$post({ json: { plan: sentPlan } })).json(),
        );
        // Uma falha depois de gravar também muda o que há para ler.
        await invalidate(
          taskKeys.all,
          financeKeys.all,
          milestoneKeys.all,
          chatKeys.sessions,
          ...AUTOMATION_KEYS,
        );
        if (!result.ok) return result;
        saved = {
          ...result.data,
          requestIds: sentPlan.requests.map((request) => request.requestId),
        };
        useChatStore.getState().dropPlan(id);
        return succeeded;
      });
      return {
        outcome,
        saved: saved as (ChatConfirmationResponse & { requestIds: string[] }) | null,
      };
    },
    /** Não grava nada: o plano sai da tela na hora, e o histórico anota se a API responder. */
    cancel() {
      const chat = useChatStore.getState();
      const open = currentPlan(sessionId);
      chat.outgoing[sessionId]?.stop();
      chat.dropOutgoing(sessionId);
      chat.dropPlan(sessionId);
      if (open === undefined) return;
      apiClient.chat.plan.cancel
        .$post({ json: { plan: open } })
        .then(() => invalidate(chatKeys.sessions))
        .catch(() => {});
    },
  };
}
