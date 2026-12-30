import {
  chatLookupRequestSchema,
  chatMessageRequestSchema,
  chatPlanChangeRequestSchema,
  chatPlanRequestSchema,
  chatSessionAddressSchema,
  chatUnderstandRequestSchema,
} from "@prumo/shared/schemas/chat.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { ChatService } from "../services/chat.service.ts";

const factory = createFactory();

export class ChatController {
  private readonly chatService: ChatService;

  constructor(chatService: ChatService) {
    this.chatService = chatService;
  }

  readonly send = factory.createHandlers(
    validateRequest("json", chatMessageRequestSchema),
    async (context) => context.json(await this.chatService.send(context.req.valid("json")), 200),
  );

  readonly understand = factory.createHandlers(
    validateRequest("json", chatUnderstandRequestSchema),
    async (context) =>
      context.json(await this.chatService.understand(context.req.valid("json")), 200),
  );

  readonly lookup = factory.createHandlers(
    validateRequest("json", chatLookupRequestSchema),
    async (context) => context.json(await this.chatService.lookup(context.req.valid("json")), 200),
  );

  readonly check = factory.createHandlers(
    validateRequest("json", chatPlanRequestSchema),
    async (context) =>
      context.json(await this.chatService.check(context.req.valid("json").plan), 200),
  );

  readonly change = factory.createHandlers(
    validateRequest("json", chatPlanChangeRequestSchema),
    async (context) => context.json(await this.chatService.change(context.req.valid("json")), 200),
  );

  readonly confirm = factory.createHandlers(
    validateRequest("json", chatPlanRequestSchema),
    async (context) =>
      context.json(await this.chatService.confirm(context.req.valid("json").plan), 200),
  );

  readonly cancel = factory.createHandlers(
    validateRequest("json", chatPlanRequestSchema),
    async (context) => {
      await this.chatService.cancel(context.req.valid("json").plan);
      return context.body(null, 204);
    },
  );

  readonly listTrainingPhrases = factory.createHandlers(async (context) =>
    context.json(await this.chatService.trainingPhrases(), 200),
  );

  readonly listSessions = factory.createHandlers(async (context) =>
    context.json(await this.chatService.sessions(), 200),
  );

  readonly readSession = factory.createHandlers(
    validateRequest("param", chatSessionAddressSchema),
    async (context) => {
      const { sessionId } = context.req.valid("param");
      return context.json(await this.chatService.session(sessionId), 200);
    },
  );
}
