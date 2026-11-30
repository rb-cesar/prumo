/** Um pedido feito no chat, como fica guardado para treinar a IA de novo. */

/** Quem interpreta a frase: as regras de texto ou o modelo treinado. */
export type PlanDrafterEngine = "rules" | "trained-model";

/** Como um cartão ficou quando a pessoa confirmou ou cancelou o plano. */
export type ReviewedCard = {
  description: string;
  amountInCents: number | null;
  envelopeName: string | null;
  wasMarked: boolean;
};

/** Os cartões vêm na mesma ordem dos gastos que o motor propôs para a frase. */
export type ChatReview = { outcome: "confirmed" | "cancelled"; cards: ReviewedCard[] };

export type ChatRequest = {
  id: string;
  phrase: string;
  /** O dia que o motor recebeu: dá sentido a "ontem" e "sexta". */
  sentOn: string;
  engine: PlanDrafterEngine;
  envelopeNames: string[];
  /** O que o motor respondeu, mesmo fora do formato. `null` se ele não respondeu. */
  reply: unknown;
  /** Por que não saiu um plano, quando não saiu. */
  failure: string | null;
  /** `null` enquanto o plano não é concluído, e nas frases que não viraram cartão. */
  review: ChatReview | null;
};
