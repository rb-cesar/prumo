/** Quem transforma fala em texto. */
export type SpeechTranscriber = {
  /** O áudio vem em base64. */
  transcribe(audio: string): Promise<string>;
};
