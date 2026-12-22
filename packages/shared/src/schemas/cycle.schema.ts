/** Ciclos: o fechamento (BR-H08) e a revisão (BR-H06), de doc/business-rules/history.md. */

import { z } from "zod";
import { cycleStartSchema, isoDateSchema } from "./_schema.base.ts";

/** Por que um pedido sobre ciclos é recusado: a tela traduz o motivo em texto. */
export type CycleReviewRefusal = "review-needs-an-answer";

/** O que fica gravado numa resposta que a pessoa deixou em branco. */
const BLANK_ANSWER = "—";

export const cycleClosingSchema = z.object({
  cycleStart: cycleStartSchema,
  /** Quantas tarefas o ciclo tinha quando acabou, concluídas ou não. */
  plannedCount: z.number().int().positive(),
});

export const cycleReviewSchema = z.object({
  cycleStart: cycleStartSchema,
  worked: z.string(),
  hindered: z.string(),
  changeNext: z.string(),
  /** O dia em que a revisão foi salva. */
  savedOn: isoDateSchema("invalid-date"),
});

const answerSchema = z.string().trim().default("");

/**
 * Para salvar a revisão do ciclo de hoje: pelo menos uma resposta, e as em branco viram "—". O ciclo
 * e o dia não vêm no pedido: quem sabe que dia é hoje é a API.
 */
export const saveCycleReviewRequestSchema = z
  .object({ worked: answerSchema, hindered: answerSchema, changeNext: answerSchema })
  .refine(
    (answers) => Object.values(answers).some((answer) => answer !== ""),
    "review-needs-an-answer",
  )
  .transform(({ worked, hindered, changeNext }) => ({
    worked: worked || BLANK_ANSWER,
    hindered: hindered || BLANK_ANSWER,
    changeNext: changeNext || BLANK_ANSWER,
  }));

/** A revisão do ciclo de hoje; `null` se ainda não foi salva. */
export const currentCycleReviewResponseSchema = z.object({ review: cycleReviewSchema.nullable() });

export type CycleClosing = z.infer<typeof cycleClosingSchema>;
export type CycleReview = z.infer<typeof cycleReviewSchema>;
export type SaveCycleReviewRequest = z.infer<typeof saveCycleReviewRequestSchema>;
export type CurrentCycleReviewResponse = z.infer<typeof currentCycleReviewResponseSchema>;
