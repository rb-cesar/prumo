import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useYunaQueries } from "@/queries/yuna.queries";
import { useAccessStore } from "@/stores/access.store";
import { type ChatEntry, chatPageMapper } from "./chat-page.mapper";
import { useTimeNotices } from "./use-time-notices";

export function useChatPage() {
  const accessKey = useAccessStore((state) => state.accessKey) ?? "";
  const yuna = useYunaQueries(accessKey);
  const [text, setText] = useState("");
  useTimeNotices();
  // O que já estava guardado quando a tela abriu: isso não se anima de novo.
  const [stored] = useState(() => new Set(yuna.messages.map((message) => message.id)));
  const { say } = useLocalSearchParams<{ say?: string }>();

  // Voltar para a conversa depois de uma pausa pode cair num dia novo.
  useFocusEffect(
    useCallback(() => {
      void yuna.turnDayIfDue();
    }, [yuna.turnDayIfDue]),
  );

  // O pedido escrito na tela de tarefas chega pelo endereço e é enviado uma vez.
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (!say) {
      sent.current = null;
      return;
    }
    if (sent.current === say) return;
    sent.current = say;
    router.setParams({ say: "" });
    if (!yuna.send(say)) setText(say);
  }, [say, yuna.send]);

  // A mesma lista e as mesmas funções de um desenho para o outro: é o que deixa a conversa quieta.
  const entries = useMemo(
    () => chatPageMapper.toEntries(yuna.messages, yuna.isAnswering),
    [yuna.messages, yuna.isAnswering],
  );
  const isNew = useCallback(
    (entry: ChatEntry) => entry.kind === "bubble" && !stored.has(entry.messageId),
    [stored],
  );
  const approval = useRef(yuna.answerApproval);
  approval.current = yuna.answerApproval;
  const answerApproval = useCallback(
    (approvalId: string, approved: boolean) => approval.current(approvalId, approved),
    [],
  );

  const send = (request: string) => {
    if (request.trim() === "" || yuna.isAnswering) return;
    // Recusado, o texto continua na caixa.
    if (yuna.send(request.trim())) setText("");
  };

  return {
    state: { isAnswering: yuna.isAnswering, hasFailed: yuna.hasFailed },
    view: {
      text,
      entries,
      isNew,
    },
    controls: { change: setText },
    actions: {
      send,
      answerApproval,
    },
  };
}
