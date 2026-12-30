import { Hono } from "hono";
import type { VoiceController } from "../controllers/voice.controller.ts";

export const voiceRoutes = (voiceController: VoiceController) =>
  new Hono().post("/voice/transcriptions", ...voiceController.transcribe);
