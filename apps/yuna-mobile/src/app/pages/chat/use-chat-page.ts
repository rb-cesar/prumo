import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KeyboardEvents } from "react-native-keyboard-controller";
import { useYunaQueries } from "@/queries/yuna.queries";
import { useAccessStore } from "@/stores/access.store";
import { useYunaStore } from "@/stores/yuna.store";
import { type ChatEntry, chatPageMapper } from "./chat-page.mapper";

export function useChatPage() {
  const accessKey = useAccessStore((state) => state.accessKey) ?? "";
  const yuna = useYunaQueries(accessKey);
  const [text, setText] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const doneCount = useYunaStore((state) => state.doneCount);

  // O teclado some também pelo botão voltar, sem a caixa perder o foco: o que vale é ele.
  useEffect(() => {
    // Os da biblioteca: a janela não muda mais de tamanho, e é disso que os do React Native dependem.
    const shows = KeyboardEvents.addListener("keyboardDidShow", () => setIsKeyboardOpen(true));
    const hides = KeyboardEvents.addListener("keyboardDidHide", () => setIsKeyboardOpen(false));
    return () => {
      shows.remove();
      hides.remove();
    };
  }, []);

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
    yuna.send(say);
  }, [say, yuna.send]);

  // A mesma lista e as mesmas funções de um desenho para o outro: é o que deixa a conversa quieta.
  const entries = useMemo(
    () => chatPageMapper.toLiveEntries(yuna.messages, yuna.queued, yuna.isAnswering),
    [yuna.messages, yuna.queued, yuna.isAnswering],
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

  // Uma conversa que já estava guardada não se anima de novo.
  const last = yuna.messages.at(-1);
  const reply = last && !stored.has(last.id) ? chatPageMapper.toReply(last) : null;

  const send = (request: string) => {
    if (request.trim() === "") return;
    yuna.send(request.trim());
    setText("");
  };

  return {
    state: { isAnswering: yuna.isAnswering, hasFailed: yuna.hasFailed, canRetry: yuna.canRetry },
    view: {
      text,
      entries,
      isNew,
      situation: {
        failed: yuna.hasFailed,
        answering: yuna.isAnswering,
        speaking: yuna.isAnswering && (reply?.hasText ?? false),
        recording: isRecording,
        keyboardOpen: isKeyboardOpen,
        typedLength: text.length,
        doneCount,
        reply,
      },
    },
    controls: { change: setText, setRecording: setIsRecording },
    actions: {
      send,
      answerApproval,
      retry: yuna.retry,
    },
  };
}
