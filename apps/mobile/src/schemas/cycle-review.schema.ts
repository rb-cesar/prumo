/** Revisão do ciclo (doc/business-rules/history.md, BR-H06). */

import { cycleStartSchema, isoDateSchema } from "@prumo/shared/schemas/_schema.base";
import { z } from "zod";

/** O que fica gravado numa resposta que a pessoa deixou em branco. */
const BLANK_ANSWER = "—";

/** O que vale para uma revisão olhando só para ela, na leitura do banco. */
export const cycleReviewSchema = z.object({
  /** O domingo que começa o ciclo revisado. */
  cycleStart: cycleStartSchema,
  worked: z.string(),
  hindered: z.string(),
  changeNext: z.string(),
  /** O dia em que a revisão foi salva. */
  savedOn: isoDateSchema("invalid-date"),
});

/** Para salvar uma revisão: pelo menos uma resposta; as em branco viram "—". */
export const newCycleReviewSchema = cycleReviewSchema.transform((review, context) => {
  const answers = [review.worked, review.hindered, review.changeNext].map((answer) =>
    answer.trim(),
  );
  if (answers.every((answer) => answer === "")) {
    context.addIssue({ code: "custom", message: "review-needs-an-answer" });
    return z.NEVER;
  }
  const [worked, hindered, changeNext] = answers.map((answer) => answer || BLANK_ANSWER) as [
    string,
    string,
    string,
  ];
  return { ...review, worked, hindered, changeNext };
});

export type CycleReview = Readonly<z.output<typeof cycleReviewSchema>>;
export type NewCycleReviewInput = z.input<typeof newCycleReviewSchema>;

/** Por que uma revisão é recusada: a tela traduz o motivo em texto. */
export type CycleReviewRefusal =
  | "review-needs-an-answer"
  | "invalid-date"
  | "cycle-must-start-on-sunday";

/** A linha do banco como entrada não confiável: confere o formato e depois a revisão. */
export const cycleReviewRowSchema = z
  .object({
    cycle_start: z.string(),
    worked: z.string(),
    hindered: z.string(),
    change_next: z.string(),
    saved_on: z.string(),
  })
  .transform((row) => ({
    cycleStart: row.cycle_start,
    worked: row.worked,
    hindered: row.hindered,
    changeNext: row.change_next,
    savedOn: row.saved_on,
  }))
  .pipe(cycleReviewSchema);
