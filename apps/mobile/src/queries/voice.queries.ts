/* O que a tela pede para a fala: gravar no aparelho e transcrever na API. O áudio não é guardado. */

import type { TranscriptionResponse } from "@prumo/shared/schemas/voice.schema";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { handleError } from "../helpers/handle-error";
import { apiClient } from "../infra/api-client";
import { AudioRecorder } from "../infra/audio-recorder";

export function useVoiceQueries() {
  const [recorder] = useState(() => new AudioRecorder());
  const transcription = useMutation({
    mutationFn: (audio: string) =>
      handleError<TranscriptionResponse>(async () =>
        (await apiClient.voice.transcriptions.$post({ json: { audio } })).json(),
      ),
    networkMode: "always",
  });

  return {
    /** Falha se a pessoa negar o microfone ou o aparelho não gravar. */
    record: () => recorder.start(),
    discard: () => recorder.discard(),
    /** O volume do microfone agora, de 0 a 1. */
    level: () => recorder.level(),
    /** Para de gravar e devolve o que foi dito. */
    async transcribe() {
      const outcome = await transcription.mutateAsync(await recorder.finish());
      return outcome.ok ? { ok: true as const, data: outcome.data.text } : outcome;
    },
  };
}
