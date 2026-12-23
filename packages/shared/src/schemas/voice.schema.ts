import { z } from "zod";

/** Uns 7 MB de áudio: minutos de fala gravada no celular. */
const LONGEST_AUDIO_IN_CHARACTERS = 10_000_000;

export const transcriptionRequestSchema = z.object({
  /** O arquivo de áudio inteiro, em base64. */
  audio: z
    .base64("invalid-audio")
    .min(1, "invalid-audio")
    .max(LONGEST_AUDIO_IN_CHARACTERS, "audio-too-long"),
});
export type TranscriptionRequest = z.output<typeof transcriptionRequestSchema>;

export type TranscriptionResponse = { text: string };
