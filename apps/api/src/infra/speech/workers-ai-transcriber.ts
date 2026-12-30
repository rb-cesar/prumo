import type { SpeechTranscriber } from "./speech-transcriber.ts";

const MODEL = "@cf/openai/whisper-large-v3-turbo";

/** A parte do Workers AI que se usa aqui. */
export type SpeechModel = {
  run(model: typeof MODEL, input: Record<string, unknown>): Promise<{ text?: string }>;
};

/** O Whisper do Cloudflare. No plano grátis, a cota do dia acaba sem cobrança. */
export class WorkersAiTranscriber implements SpeechTranscriber {
  private readonly ai: SpeechModel;

  constructor(ai: SpeechModel) {
    this.ai = ai;
  }

  async transcribe(audio: string): Promise<string> {
    const { text } = await this.ai.run(MODEL, { audio, language: "pt", vad_filter: true });
    return (text ?? "").trim();
  }
}
