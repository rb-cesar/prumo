// As frases do chat e as variantes delas. Os itens têm o formato em que o modelo responde.
import { z } from "zod";

export const itemSchema = z.object({
  sourceText: z.string(),
  action: z.enum(["createExpense", "createTask", "unsupported"]),
  description: z.string(),
  /** Em reais. */
  amount: z.number().positive().nullable(),
  envelopeName: z.string().nullable(),
  days: z.number().int().nullable(),
  time: z.string().nullable(),
  direction: z.enum(["expense", "income"]).nullable(),
  done: z.boolean().nullable(),
});

/** `pendente` ainda não foi conferida; `prova` nunca entra no treino. */
export const PHRASE_USES = ["pendente", "treino", "prova", "fora"] as const;

export const phraseSchema = z.object({
  id: z.string(),
  /** O dia em que a frase foi escrita. */
  hoje: z.string(),
  frase: z.string(),
  itens: z.array(itemSchema),
  use: z.enum(PHRASE_USES),
  /** O que olhar com cuidado, quando há motivo. */
  hint: z.string().nullable(),
});

export const variantSchema = z.object({
  id: z.string(),
  phraseId: z.string(),
  hoje: z.string(),
  frase: z.string(),
  itens: z.array(itemSchema),
  origin: z.enum(["codigo", "ia"]),
  status: z.enum(["aprovada", "por-revisar"]),
});

export type Item = z.infer<typeof itemSchema>;
export type PhraseUse = (typeof PHRASE_USES)[number];
export type Phrase = z.infer<typeof phraseSchema>;
export type Variant = z.infer<typeof variantSchema>;

export type RewriteStatus = {
  running: boolean;
  done: number;
  total: number;
  /** Reescritas recusadas pela conferência. */
  rejected: number;
  error: string | null;
};

export type DataDto = { phrases: Phrase[]; variants: Variant[]; rewrite: RewriteStatus };
