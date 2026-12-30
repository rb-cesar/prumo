/* O microfone do aparelho: grava num arquivo, devolve em base64 e apaga. O áudio não fica guardado. */

import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { File } from "expo-file-system";
import { useState } from "react";

/** Fala é entendida bem com pouco, e o envio pelo celular fica leve. */
const OPTIONS = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64_000,
  isMeteringEnabled: true,
};
/** Abaixo disto é silêncio, em decibéis; a fala comum fica nos 45 acima. */
const SILENCE_IN_DB = -50;
const SPEECH_RANGE_IN_DB = 45;

export function useMicrophone() {
  const recorder = useAudioRecorder(OPTIONS);
  // Sobe a cada descarte, para um microfone liberado tarde não ficar ligado.
  const [session] = useState(() => ({ discards: 0, isOn: false }));

  async function stop(): Promise<string | null> {
    if (!session.isOn) return null;
    session.isOn = false;
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
    return recorder.uri;
  }

  return {
    /**
     * Pede o microfone e começa; `false` se foi descartado antes disso. Falha se a pessoa negar ou o
     * aparelho não gravar.
     */
    async start(): Promise<boolean> {
      const { discards } = session;
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) throw new Error("Microfone negado");
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (discards !== session.discards) return false;
      recorder.record();
      session.isOn = true;
      return true;
    },
    /** O volume agora, de 0 (silêncio) a 1. */
    level(): number {
      if (!session.isOn) return 0;
      const decibels = recorder.getStatus().metering ?? SILENCE_IN_DB;
      return Math.min(1, Math.max(0, (decibels - SILENCE_IN_DB) / SPEECH_RANGE_IN_DB));
    },
    /** Para e devolve o que foi gravado. */
    async finish(): Promise<string> {
      const uri = await stop();
      if (uri === null) return "";
      const file = new File(uri);
      const audio = await file.base64();
      file.delete();
      return audio;
    },
    /** Para sem usar o que foi gravado. */
    async discard(): Promise<void> {
      session.discards += 1;
      const uri = await stop();
      if (uri !== null) new File(uri).delete();
    },
  };
}
