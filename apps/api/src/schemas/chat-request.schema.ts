import { chatModeSchema, planDrafterEngineSchema } from "@prumo/shared/schemas/chat.schema";
import { z } from "zod";

/** Um pedido feito no chat, guardado para treinar a IA de novo. */

const reviewedCardSchema = z.object({
  description: z.string(),
  amountInCents: z.number().int().nullable(),
  envelopeName: z.string().nullable(),
  wasMarked: z.boolean(),
});

export const chatReviewSchema = z.object({
  outcome: z.enum(["confirmed", "cancelled"]),
  /** Na mesma ordem dos gastos que o motor propôs para a frase. */
  cards: z.array(reviewedCardSchema),
});

export const chatRequestSchema = z.object({
  id: z.uuid(),
  sessionId: z.uuid(),
  phrase: z.string(),
  mode: chatModeSchema,
  /** O dia que o motor recebeu: dá sentido a "ontem" e "sexta". */
  sentOn: z.string(),
  engine: planDrafterEngineSchema,
  envelopeNames: z.array(z.string()),
  /** O que o motor respondeu, mesmo fora do formato. `null` se ele não respondeu. */
  reply: z.unknown(),
  failure: z.string().nullable(),
  /** `null` enquanto o plano não é concluído. */
  review: chatReviewSchema.nullable(),
});

export type ReviewedCard = z.infer<typeof reviewedCardSchema>;
export type ChatReview = z.infer<typeof chatReviewSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
