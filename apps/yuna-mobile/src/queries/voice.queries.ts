/* O que a tela pede para a fala: gravar no aparelho e transcrever na API. */

import type { TranscriptionResponse } from "@prumo/shared/schemas/voice.schema";
import { handleError } from "../helpers/handle-error";
import { apiClient } from "../infra/api-client";
import { useMicrophone } from "../infra/microphone";

export function useVoiceQueries() {
  const microphone = useMicrophone();

  return {
    record: microphone.start,
    discard: microphone.discard,
    level: microphone.level,
    /** Para de gravar e devolve o que foi dito. */
    async transcribe() {
      const audio = await microphone.finish();
      if (audio === "") return { ok: true as const, data: { text: "" } };
      return handleError<TranscriptionResponse>(async () =>
        (await apiClient.voice.transcriptions.$post({ json: { audio } })).json(),
      );
    },
  };
}
