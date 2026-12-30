/* A conversa ao vivo com a Yuna. */

import { useAgentChat } from "@cloudflare/ai-chat/react";
import { IDLE_BEFORE_NEW_DAY_IN_MS } from "@prumo/shared/schemas/chat-day.schema";
import { useQueryClient } from "@tanstack/react-query";
import { useAgent } from "agents/react";
import type { UIMessage } from "ai";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { AppState } from "react-native";
import { handleError } from "../helpers/handle-error";
import { yunaConnectionOf, yunaDays } from "../infra/yuna-client";
import { milestoneKeys } from "./milestone.queries";
import { taskKeys } from "./task.queries";

export function useYunaQueries(accessKey: string) {
  const queryClient = useQueryClient();
  const connection = useMemo(() => yunaConnectionOf(accessKey), [accessKey]);
  const agent = useAgent(connection.agent);
  const chat = useAgentChat({ agent, headers: connection.headers });

  // Cada resposta de tool pode ter mudado tarefas ou milestones: as listas são lidas de novo.
  const answered = chat.messages
    .flatMap((message) => message.parts)
    .filter(
      (part) =>
        part.type === "data-tasks" || ("state" in part && part.state === "output-available"),
    ).length;
  useEffect(() => {
    if (answered === 0) return;
    void queryClient.invalidateQueries({ queryKey: taskKeys.all });
    void queryClient.invalidateQueries({ queryKey: milestoneKeys.all });
  }, [answered, queryClient]);

  // A virada do dia. Sem rede, segue como está: o pedido de resposta é que avisa da falta dela.
  const lastSpokeAt = useRef(0);
  const turning = useRef<Promise<void> | null>(null);
  const isSendWaiting = useRef(false);
  const latest = useRef(chat);
  latest.current = chat;
  /** Se já passou tempo bastante desde o último pedido para o dia poder ter virado. */
  const isDayInDoubt = useCallback(
    () => Date.now() - lastSpokeAt.current >= IDLE_BEFORE_NEW_DAY_IN_MS,
    [],
  );

  const turnDayIfDue = useCallback(async () => {
    if (!isDayInDoubt()) return;
    turning.current ??= handleError(yunaDays.turn)
      .then((outcome) => {
        // Quem ficou desligado na virada não recebeu o aviso de limpar.
        const { messages, setMessages } = latest.current;
        if (outcome.ok && outcome.data.isChatEmpty && messages.length > 0) setMessages([]);
      })
      .finally(() => {
        turning.current = null;
      });
    await turning.current;
  }, [isDayInDoubt]);

  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void turnDayIfDue();
    });
    return () => listener.remove();
  }, [turnDayIfDue]);

  const say = (text: string) => {
    lastSpokeAt.current = Date.now();
    void latest.current.sendMessage({ text });
  };

  return {
    turnDayIfDue,
    messages: chat.messages as UIMessage[],
    isAnswering: chat.status === "submitted" || chat.status === "streaming" || chat.isStreaming,
    hasFailed: chat.status === "error",
    /**
     * `false` se ainda há um pedido esperando a virada do dia. Só depois de uma pausa há espera: o dia
     * anterior precisa sair antes de o pedido entrar.
     */
    send(text: string) {
      if (isSendWaiting.current) return false;
      if (!isDayInDoubt()) {
        say(text);
        return true;
      }
      isSendWaiting.current = true;
      void turnDayIfDue().then(() => {
        isSendWaiting.current = false;
        say(text);
      });
      return true;
    },
    /** O ok, ou não, para apagar. */
    answerApproval: (approvalId: string, approved: boolean) =>
      void chat.addToolApprovalResponse({ id: approvalId, approved }),
  };
}
