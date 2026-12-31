/* A conversa ao vivo com a Yuna. */

import { useAgentChat } from "@cloudflare/ai-chat/react";
import { generateId } from "@prumo/shared/helpers/ids";
import { IDLE_BEFORE_NEW_DAY_IN_MS } from "@prumo/shared/schemas/chat-day.schema";
import { useQueryClient } from "@tanstack/react-query";
import { useAgent } from "agents/react";
import type { UIMessage } from "ai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

  // O que a pessoa mandou e ainda não entrou na conversa. Aparece na hora; segue quando der.
  const [queue, setQueue] = useState<UIMessage[]>([]);
  const [deliveries, setDeliveries] = useState(0);
  const isDelivering = useRef(false);
  const isAnswering =
    chat.status === "submitted" || chat.status === "streaming" || chat.isStreaming;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `deliveries` chama o próximo da fila
  useEffect(() => {
    const [next] = queue;
    if (next === undefined || isAnswering || isDelivering.current) return;
    isDelivering.current = true;
    // Depois de uma pausa, o dia anterior precisa sair antes de o pedido entrar.
    void turnDayIfDue()
      .then(() => {
        lastSpokeAt.current = Date.now();
        const delivery = latest.current.sendMessage(next);
        setQueue((waiting) => waiting.slice(1));
        return delivery;
      })
      .finally(() => {
        isDelivering.current = false;
        setDeliveries((count) => count + 1);
      });
  }, [queue, isAnswering, deliveries, turnDayIfDue]);

  const messages = chat.messages as UIMessage[];
  const queued = useMemo(
    () => queue.filter((waiting) => !messages.some(({ id }) => id === waiting.id)),
    [queue, messages],
  );
  const last = messages.at(-1);
  // Repetir o que já mexeu em alguma coisa poderia fazer a mesma coisa duas vezes.
  const hasActed = last?.parts.some((part) => part.type.startsWith("tool-")) ?? false;

  return {
    turnDayIfDue,
    messages,
    /** Os que esperam a vez, na ordem em que foram mandados. */
    queued,
    isAnswering,
    hasFailed: chat.status === "error",
    canRetry: chat.status === "error" && !hasActed,
    retry: () => void chat.regenerate(),
    send(text: string) {
      const parts = [{ type: "text" as const, text }];
      setQueue((waiting) => [...waiting, { id: generateId(), role: "user", parts }]);
    },
    /** O ok, ou não, para apagar. */
    answerApproval: (approvalId: string, approved: boolean) =>
      void chat.addToolApprovalResponse({ id: approvalId, approved }),
  };
}
