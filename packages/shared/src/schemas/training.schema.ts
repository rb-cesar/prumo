/** O que a API entrega ao painel de treino. */

import { z } from "zod";

export const trainingPhraseSchema = z.object({
  id: z.uuid(),
  phrase: z.string(),
  sentOn: z.string(),
  /** O que o motor respondeu, mesmo fora do formato. */
  reply: z.unknown(),
  review: z
    .object({
      outcome: z.enum(["confirmed", "cancelled"]),
      cards: z.array(
        z.object({
          description: z.string(),
          amountInCents: z.number().nullable(),
          envelopeName: z.string().nullable(),
          wasMarked: z.boolean(),
        }),
      ),
      tasks: z
        .array(
          z.object({
            title: z.string(),
            dueDate: z.string(),
            dueTime: z.string(),
            amountInCents: z.number().nullable(),
            direction: z.enum(["expense", "income"]),
            isDone: z.boolean(),
            wasMarked: z.boolean(),
          }),
        )
        .nullable(),
    })
    .nullable(),
});

export const trainingPhraseListSchema = z.object({ phrases: z.array(trainingPhraseSchema) });

export type TrainingPhrase = z.infer<typeof trainingPhraseSchema>;
export type TrainingPhraseListResponse = z.infer<typeof trainingPhraseListSchema>;
