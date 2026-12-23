import { type ChatRequestModel, chatRequestModel } from "../models/chat-request.model.ts";
import { type ChatRequest, chatRequestSchema } from "../schemas/chat-request.schema.ts";

export class ChatRequestMapper {
  fromDatabase(model: ChatRequestModel): ChatRequest {
    return chatRequestSchema.parse({
      id: model.id,
      sessionId: model.session_id,
      phrase: model.phrase,
      mode: model.mode,
      sentOn: model.sent_on,
      engine: model.engine,
      envelopeNames: model.envelope_names,
      reply: model.reply ?? null,
      failure: model.failure,
      review:
        model.outcome === null
          ? null
          : {
              outcome: model.outcome,
              cards: model.reviewed_cards,
              tasks: model.reviewed_tasks ?? null,
            },
    });
  }

  toDatabase(request: ChatRequest): ChatRequestModel {
    return chatRequestModel.parse({
      id: request.id,
      session_id: request.sessionId,
      phrase: request.phrase,
      mode: request.mode,
      sent_on: request.sentOn,
      engine: request.engine,
      envelope_names: request.envelopeNames,
      reply: request.reply ?? null,
      failure: request.failure,
      outcome: request.review?.outcome ?? null,
      reviewed_cards: request.review?.cards ?? null,
      reviewed_tasks: request.review?.tasks ?? null,
    });
  }
}
