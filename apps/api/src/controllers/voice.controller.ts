import { transcriptionRequestSchema } from "@prumo/shared/schemas/voice.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { TranscriptionService } from "../services/transcription.service.ts";

const factory = createFactory();

export class VoiceController {
  private readonly transcriptionService: TranscriptionService;

  constructor(transcriptionService: TranscriptionService) {
    this.transcriptionService = transcriptionService;
  }

  readonly transcribe = factory.createHandlers(
    validateRequest("json", transcriptionRequestSchema),
    async (context) =>
      context.json(await this.transcriptionService.transcribe(context.req.valid("json")), 200),
  );
}
