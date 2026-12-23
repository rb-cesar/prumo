import { Hono } from "hono";
import type { ChatController } from "../controllers/chat.controller.ts";

export const chatRoutes = (chatController: ChatController) =>
  new Hono()
    .get("/chat/sessions", ...chatController.listSessions)
    .get("/chat/training-phrases", ...chatController.listTrainingPhrases)
    .get("/chat/sessions/:sessionId", ...chatController.readSession)
    .post("/chat/messages", ...chatController.send)
    .post("/chat/understand", ...chatController.understand)
    .post("/chat/lookups", ...chatController.lookup)
    .post("/chat/plan/check", ...chatController.check)
    .post("/chat/plan/change", ...chatController.change)
    .post("/chat/plan/confirm", ...chatController.confirm)
    .post("/chat/plan/cancel", ...chatController.cancel);
