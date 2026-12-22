import type { PlanDrafterEngine } from "@prumo/shared/schemas/chat.schema";

/** Só a frase, o dia e os nomes dos envelopes (BR-C08). */
export type PlanDraftRequest = {
  phrase: string;
  today: string;
  envelopeNames: string[];
};

/** response não é confiável: passa por parsePlanDraft antes de virar plano. */
export type PlanDraftResult = { engine: PlanDrafterEngine; response: unknown };

export type PlanDrafter = {
  draftPlan(request: PlanDraftRequest): Promise<PlanDraftResult>;
};
