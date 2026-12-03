/**
 * O motor do chat atrás de um contrato (ADR 0004): ele só transforma a frase num rascunho. Quem decide
 * o que é válido e quem grava é o código do app. Trocar de motor não muda regras nem telas.
 */

import { z } from "zod";
import type { PlanDrafterEngine } from "../../domain/chat/chat-request";

/** Tudo o que o motor recebe (chat.md, BR-C08): nada do que está gravado. */
export type PlanDraftRequest = {
  phrase: string;
  today: string;
  envelopeNames: string[];
};

/** A tela diz à pessoa quem interpretou a frase. */
export type { PlanDrafterEngine };

export type PlanDrafter = {
  engine: PlanDrafterEngine;
  /** A resposta não é confiável: passa por `parsePlanDraft` antes de virar plano. */
  draftPlan(request: PlanDraftRequest): Promise<unknown>;
};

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

export type PlanDraft = z.infer<typeof planDraftSchema>;

/** `null` quando a resposta do motor não tem o formato combinado. */
export function parsePlanDraft(response: unknown): PlanDraft | null {
  const parsed = planDraftSchema.safeParse(response);
  return parsed.success ? parsed.data : null;
}

/** Para os testes: devolve sempre a mesma resposta (inclusive uma ruim) e guarda o que recebeu. */
export function createFakePlanDrafter(response: unknown = { items: [] }) {
  const requests: PlanDraftRequest[] = [];
  return {
    engine: "rules" as const,
    requests,
    async draftPlan(request: PlanDraftRequest): Promise<unknown> {
      requests.push(request);
      return response;
    },
  };
}
