import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useVoiceQueries } from "@/queries/voice.queries";

/** Gravação mais longa que isto termina sozinha. */
const LONGEST_RECORDING_IN_MS = 120_000;

export type VoiceStatus = "idle" | "recording" | "transcribing";

type Box = {
  value: string;
  onChange: (value: string) => void;
  onSend: (value: string) => void;
};

/** Grava, transcreve e escreve na caixa de texto. A pessoa confere e envia. */
export function useVoiceInput(box: Box) {
  const voice = useVoiceQueries();
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [errorText, setErrorText] = useState<string | null>(null);
  const limit = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isStarting = useRef(false);
  // O que está na caixa agora: a transcrição chega depois de a tela ter mudado.
  const latest = useRef({ box, voice });
  latest.current = { box, voice };

  const fail = (reason: string) => setErrorText(failureMapper.toText(reason));

  const discard = useCallback(() => {
    clearTimeout(limit.current);
    void latest.current.voice.discard();
    setStatus("idle");
  }, []);

  // Ao sair da tela, o microfone desliga.
  useFocusEffect(useCallback(() => discard, [discard]));

  /** A caixa com o que foi dito, ou `null` se nada chegou. */
  async function finish(): Promise<string | null> {
    clearTimeout(limit.current);
    setStatus("transcribing");
    const outcome = await latest.current.voice.transcribe().catch(() => {
      // O arquivo gravado não pôde ser lido.
      return { ok: false as const, reason: "microphone-unavailable" };
    });
    setStatus("idle");
    if (!outcome.ok || outcome.data.text === "") {
      fail(outcome.ok ? "nothing-heard" : outcome.reason);
      return null;
    }
    const { value, onChange } = latest.current.box;
    const written = value === "" ? outcome.data.text : `${value} ${outcome.data.text}`;
    onChange(written);
    return written;
  }

  async function start() {
    // Um segundo toque enquanto o microfone abre não começa outra gravação.
    if (isStarting.current) return;
    isStarting.current = true;
    setErrorText(null);
    try {
      if (!(await voice.record())) return;
    } catch {
      return fail("microphone-unavailable");
    } finally {
      isStarting.current = false;
    }
    limit.current = setTimeout(() => void finish(), LONGEST_RECORDING_IN_MS);
    setStatus("recording");
  }

  return {
    status,
    errorText,
    level: voice.level,
    start: () => void start(),
    finish: () => void finish(),
    /** Encerra a gravação e já envia o que foi dito. */
    async finishAndSend() {
      const written = await finish();
      if (written !== null) latest.current.box.onSend(written);
    },
    discard,
  };
}
