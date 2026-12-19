/** Um pedido feito no chat, como fica guardado para treinar a IA de novo. */

import { z } from "zod";

/** Quem interpreta a frase: as regras de texto ou o modelo treinado. */
const planDrafterEngineSchema = z.enum(["rules", "trained-model"]);

const reviewOutcomeSchema = z.enum(["confirmed", "cancelled"]);

/** Como um cartão ficou quando a pessoa confirmou ou cancelou o plano. */
const reviewedCardSchema = z.object({
  description: z.string(),
  amountInCents: z.number().int().nullable(),
  envelopeName: z.string().nullable(),
  wasMarked: z.boolean(),
});

const chatReviewSchema = z.object({
  outcome: reviewOutcomeSchema,
  /** Os cartões vêm na mesma ordem dos gastos que o motor propôs para a frase. */
  cards: z.array(reviewedCardSchema),
});

const chatRequestSchema = z.object({
  id: z.string(),
  phrase: z.string(),
  /** O dia que o motor recebeu: dá sentido a "ontem" e "sexta". */
  sentOn: z.string(),
  engine: planDrafterEngineSchema,
  envelopeNames: z.array(z.string()),
  /** O que o motor respondeu, mesmo fora do formato. `null` se ele não respondeu. */
  reply: z.unknown(),
  /** Por que não saiu um plano, quando não saiu. */
  failure: z.string().nullable(),
  /** `null` enquanto o plano não é concluído, e nas frases que não viraram cartão. */
  review: chatReviewSchema.nullable(),
});

export type PlanDrafterEngine = z.output<typeof planDrafterEngineSchema>;
export type ReviewedCard = z.output<typeof reviewedCardSchema>;
export type ChatReview = z.output<typeof chatReviewSchema>;
export type ChatRequest = z.output<typeof chatRequestSchema>;

/** A linha do banco como entrada não confiável: confere o formato e depois o pedido. */
export const chatRequestRowSchema = z
  .object({
    id: z.string(),
    phrase: z.string(),
    sent_on: z.string(),
    engine: planDrafterEngineSchema,
    envelope_names: z.string(),
    reply: z.string().nullable(),
    failure: z.string().nullable(),
    outcome: reviewOutcomeSchema.nullable(),
    reviewed_cards: z.string().nullable(),
  })
  .transform((row) => ({
    id: row.id,
    phrase: row.phrase,
    sentOn: row.sent_on,
    engine: row.engine,
    envelopeNames: JSON.parse(row.envelope_names),
    reply: row.reply === null ? null : JSON.parse(row.reply),
    failure: row.failure,
    review:
      row.outcome === null || row.reviewed_cards === null
        ? null
        : { outcome: row.outcome, cards: JSON.parse(row.reviewed_cards) },
  }))
  .pipe(chatRequestSchema);
