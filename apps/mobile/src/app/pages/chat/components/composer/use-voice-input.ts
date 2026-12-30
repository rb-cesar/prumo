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

  /** `true` se o que foi dito chegou à caixa. */
  async function finish(): Promise<boolean> {
    clearTimeout(limit.current);
    setStatus("transcribing");
    const outcome = await voice.transcribe();
    setStatus("idle");
    if (!outcome.ok || outcome.data === "") {
      fail(outcome.ok ? "nothing-heard" : outcome.reason);
      return false;
    }
    const chat = useChatStore.getState();
    chat.write(chat.text === "" ? outcome.data : `${chat.text} ${outcome.data}`);
    return true;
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
    level: voice.level,
    finish: () => void finish(),
    /** Encerra a gravação e já envia o que foi dito. */
    async finishAndSend(send: () => void) {
      if (await finish()) send();
    },
    discard() {
      clearTimeout(limit.current);
      voice.discard();
      setStatus("idle");
    },
  };
}
