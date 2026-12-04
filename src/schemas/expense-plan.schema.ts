/** O plano de gastos que a pessoa confere antes de gravar (chat.md, BR-C02, BR-C04 e BR-C11). */

import { z } from "zod";

/** Os avisos de "só atenção": a pessoa pode marcar mesmo assim. */
const attentionKindSchema = z.enum([
  "another-day",
  "over-budget",
  "negative-balance",
  "duplicate-today",
]);

const draftedExpenseSchema = z.object({
  id: z.string(),
  /** O pedaço da frase que virou este gasto. */
  sourceText: z.string(),
  description: z.string(),
  amountInCents: z.number().int().nullable(),
  envelopeName: z.string().nullable(),
});

const expenseCardSchema = z.object({
  id: z.string(),
  description: z.string(),
  /** Como está no campo; o valor em centavos sai daqui. */
  amountText: z.string(),
  envelopeId: z.string().nullable(),
  suggestedEnvelopeId: z.string().nullable(),
  saidAnotherDay: z.boolean(),
  isMarked: z.boolean(),
  /** Avisos que a pessoa já viu quando marcou. Um aviso fora desta lista desmarca o cartão. */
  seenAttention: z.array(attentionKindSchema),
  wasUnmarkedByNewAlert: z.boolean(),
});

export type AttentionKind = z.output<typeof attentionKindSchema>;
/** Um gasto como veio do motor, já com o id que o lançamento vai ter. */
export type DraftedExpense = z.output<typeof draftedExpenseSchema>;
export type ExpenseCard = Readonly<z.output<typeof expenseCardSchema>>;
/** Os cartões de gasto em conferência, na ordem em que entraram. */
export type ExpensePlan = readonly ExpenseCard[];
export type ExpenseCardChange = Partial<
  Pick<ExpenseCard, "description" | "amountText" | "envelopeId">
>;
