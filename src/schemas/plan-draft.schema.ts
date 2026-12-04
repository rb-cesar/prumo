/** O rascunho do motor do chat: o formato combinado entre o motor e o app (ADR 0004). */

import { z } from "zod";

const draftItemSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("createExpense"),
    /** O pedaço da frase que virou este item. */
    sourceText: z.string(),
    /** Vazia e valores `null` significam "não sei": o cartão pede à pessoa. */
    description: z.string(),
    amountInCents: z.number().int().positive().nullable(),
    envelopeName: z.string().nullable(),
  }),
  z.object({
    action: z.literal("createTask"),
    /** O pedaço da frase que virou esta tarefa. */
    sourceText: z.string(),
    /** O título curto escrito pela IA. Vazio: o app usa o próprio pedaço da frase. */
    title: z.string(),
    /** Dias a partir de hoje (0 é hoje, negativo é passado) e hora `HH:MM`. `null` é "não disse". */
    days: z.number().nullable(),
    time: z.string().nullable(),
    /** A pessoa diz que já fez (ou já recebeu): a tarefa nasce concluída. */
    done: z.boolean(),
    amountInCents: z.number().int().positive().nullable(),
    direction: z.enum(["expense", "income"]).nullable(),
  }),
  /** A saída do motor para o que o app não faz (BR-C10). */
  z.object({ action: z.literal("unsupported"), sourceText: z.string() }),
]);

const planDraftSchema = z.object({ items: z.array(draftItemSchema) });

export type PlanDraft = z.output<typeof planDraftSchema>;

/** `null` quando a resposta do motor não tem o formato combinado. */
export function parsePlanDraft(response: unknown): PlanDraft | null {
  const parsed = planDraftSchema.safeParse(response);
  return parsed.success ? parsed.data : null;
}
