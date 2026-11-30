/**
 * Motor do chat com o modelo treinado: monta o texto como no treino e converte a resposta para o
 * contrato. Não sabe como o modelo roda: o motor de texto entra por parâmetro.
 */

import type { PlanDrafter } from "./plan-drafter";
import instructionsFile from "./trained-model-instructions.txt?raw";

export type ModelCompletionRequest = {
  prompt: string;
  /** JSON Schema que trava o desenho da resposta. */
  answerSchema: object;
};

export type LanguageModelEngine = {
  /** Devolve o texto que o modelo escreveu, sem nenhuma garantia sobre ele. */
  complete(request: ModelCompletionRequest): Promise<string>;
};

const instructions = instructionsFile.trim();

/** Marcas que separam as partes da conversa: o que a pessoa escreve não pode conter nenhuma. */
const CONVERSATION_MARK = /<\|[^|]*\|>/g;

/** O mesmo texto do treino. Mudar uma letra aqui pede um modelo treinado de novo. */
export function buildModelPrompt(phrase: string): string {
  const safePhrase = phrase.replace(CONVERSATION_MARK, " ");
  return (
    `<|im_start|>system\n${instructions}<|im_end|>\n` +
    `<|im_start|>user\n${safePhrase}<|im_end|>\n` +
    "<|im_start|>assistant\n<think>\n\n</think>\n\n"
  );
}

const nullable = (schema: object) => ({ anyOf: [schema, { type: "null" }] });

function answerSchemaFor(envelopeNames: string[]) {
  const hasEnvelopes = envelopeNames.length > 0;
  return {
    type: "object",
    properties: {
      items: {
        type: "array",
        minItems: 1,
        maxItems: 6,
        items: {
          type: "object",
          properties: {
            sourceText: { type: "string" },
            action: { enum: ["createExpense", "unsupported"] },
            description: { type: "string" },
            amount: nullable({ type: "number" }),
            envelopeName: hasEnvelopes ? nullable({ enum: envelopeNames }) : { type: "null" },
          },
          required: ["sourceText", "action", "description", "amount", "envelopeName"],
        },
      },
    },
    required: ["items"],
  };
}

const toCents = (amountInReais: unknown) =>
  typeof amountInReais === "number" && amountInReais > 0 ? Math.round(amountInReais * 100) : null;

/** O modelo responde em reais; o contrato é em centavos. `null` quando nem dá para ler. */
function toContract(modelText: string): unknown {
  try {
    const answer: { items: Array<{ amount?: unknown }> } = JSON.parse(modelText);
    return {
      items: answer.items.map(({ amount, ...item }) => ({
        ...item,
        amountInCents: toCents(amount),
      })),
    };
  } catch {
    return null;
  }
}

export function createModelPlanDrafter(engine: LanguageModelEngine): PlanDrafter {
  return {
    engine: "trained-model",
    async draftPlan({ phrase, envelopeNames }) {
      const modelText = await engine.complete({
        prompt: buildModelPrompt(phrase),
        answerSchema: answerSchemaFor(envelopeNames),
      });
      return toContract(modelText);
    },
  };
}
