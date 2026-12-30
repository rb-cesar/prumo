import type {
  TranscriptionRequest,
  TranscriptionResponse,
} from "@prumo/shared/schemas/voice.schema";
import { ValidationError } from "../helpers/application-error.ts";
import type { SpeechTranscriber } from "../infra/speech/speech-transcriber.ts";

/** Devolve o que foi dito. Não grava o áudio nem o texto. */
export class TranscriptionService {
  private readonly transcriber: SpeechTranscriber | null;

  constructor(transcriber: SpeechTranscriber | null) {
    this.transcriber = transcriber;
  }

  async transcribe({ audio }: TranscriptionRequest): Promise<TranscriptionResponse> {
    if (this.transcriber === null) throw new ValidationError("voice-unavailable");
    return { text: await this.transcriber.transcribe(audio) };
  }
}
