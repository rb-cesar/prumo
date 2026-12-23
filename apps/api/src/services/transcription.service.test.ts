import { describe, expect, it } from "vitest";
import { TranscriptionService } from "./transcription.service.ts";

describe("TranscriptionService", () => {
  it("devolve o texto do áudio", async () => {
    const service = new TranscriptionService({ transcribe: async () => "pagar a luz" });

    expect(await service.transcribe({ audio: "AAAA" })).toEqual({ text: "pagar a luz" });
  });

  it("recusa onde não há transcrição", async () => {
    const service = new TranscriptionService(null);

    await expect(service.transcribe({ audio: "AAAA" })).rejects.toThrow("voice-unavailable");
  });
});
