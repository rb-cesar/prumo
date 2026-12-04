/**
 * O motor do chat atrás de um contrato (ADR 0004): ele só transforma a frase num rascunho. Quem decide
 * o que é válido e quem grava é o código do app. Trocar de motor não muda regras nem telas.
 */

import type { PlanDrafterEngine } from "../../schemas/chat-request.schema";

/** Tudo o que o motor recebe (chat.md, BR-C08): nada do que está gravado. */
export type PlanDraftRequest = {
  phrase: string;
  today: string;
  envelopeNames: string[];
};

export type PlanDrafter = {
  engine: PlanDrafterEngine;
  /** A resposta não é confiável: passa por `parsePlanDraft` (`schemas/plan-draft.schema.ts`) antes de virar plano. */
  draftPlan(request: PlanDraftRequest): Promise<unknown>;
};
