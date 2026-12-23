import { useEffect, useRef, useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useVoiceQueries } from "@/queries/voice.queries";
import { useChatStore } from "@/stores/chat.store";

/** Gravação mais longa que isto termina sozinha. */
const LONGEST_RECORDING_IN_MS = 120_000;

type Status = "idle" | "recording" | "transcribing";

/** Grava, transcreve e escreve na caixa de texto. A pessoa confere e envia. */
export function useVoiceInput() {
  const voice = useVoiceQueries();
  const [status, setStatus] = useState<Status>("idle");
  const [errorText, setErrorText] = useState<string | null>(null);
  const limit = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Ao sair da tela, o microfone desliga.
  const discardRef = useRef(voice.discard);
  useEffect(
    () => () => {
      clearTimeout(limit.current);
      discardRef.current();
    },
    [],
  );

  const fail = (reason: string) => setErrorText(failureMapper.toText(reason));

  async function finish() {
    clearTimeout(limit.current);
    setStatus("transcribing");
    const outcome = await voice.transcribe();
    setStatus("idle");
    if (!outcome.ok) return fail(outcome.reason);
    if (outcome.data === "") return fail("nothing-heard");
    const chat = useChatStore.getState();
    chat.write(chat.text === "" ? outcome.data : `${chat.text} ${outcome.data}`);
  }

  async function start() {
    setErrorText(null);
    try {
      await voice.record();
    } catch {
      return fail("microphone-unavailable");
    }
    limit.current = setTimeout(() => void finish(), LONGEST_RECORDING_IN_MS);
    setStatus("recording");
  }

  return {
    status,
    errorText,
    start: () => void start(),
    finish: () => void finish(),
    discard() {
      clearTimeout(limit.current);
      voice.discard();
      setStatus("idle");
    },
  };
}
