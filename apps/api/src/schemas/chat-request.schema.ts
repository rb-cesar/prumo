import { chatModeSchema, planDrafterEngineSchema } from "@prumo/shared/schemas/chat.schema";
import { z } from "zod";

/** Um pedido feito no chat, guardado para treinar a IA de novo. */

const reviewedCardSchema = z.object({
  description: z.string(),
  amountInCents: z.number().int().nullable(),
  envelopeName: z.string().nullable(),
  wasMarked: z.boolean(),
});

const reviewedTaskSchema = z.object({
  title: z.string(),
  /** `AAAA-MM-DD`, ou vazio. */
  dueDate: z.string(),
  /** `HH:MM`, ou vazio. */
  dueTime: z.string(),
  amountInCents: z.number().int().nullable(),
  direction: z.enum(["expense", "income"]),
  isDone: z.boolean(),
  wasMarked: z.boolean(),
});

export const chatReviewSchema = z.object({
  outcome: z.enum(["confirmed", "cancelled"]),
  /** Na mesma ordem dos gastos que o motor propôs para a frase. */
  cards: z.array(reviewedCardSchema),
  /** Na mesma ordem das tarefas propostas. `null` nos pedidos de antes de isso ser guardado. */
  tasks: z.array(reviewedTaskSchema).nullable(),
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
export type ReviewedTask = z.infer<typeof reviewedTaskSchema>;
export type ChatReview = z.infer<typeof chatReviewSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
