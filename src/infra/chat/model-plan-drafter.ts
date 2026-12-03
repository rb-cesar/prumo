/**
 * Motor do chat com o modelo treinado: monta o texto como no treino e converte a resposta para o
 * contrato. Não sabe como o modelo roda: o motor de texto entra por parâmetro.
 */

import { describeFullDate } from "../../shared/day-labels";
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

/**
 * O mesmo texto do treino. Mudar uma letra aqui pede um modelo treinado de novo. A primeira linha
 * da pessoa diz que dia é hoje, para a IA contar "sexta" e "dia 20" em dias a partir de hoje.
 */
export function buildModelPrompt(phrase: string, today: string): string {
  const safePhrase = phrase.replace(CONVERSATION_MARK, " ");
  return (
    `<|im_start|>system\n${instructions}<|im_end|>\n` +
    `<|im_start|>user\nHoje é ${describeFullDate(today)}.\n${safePhrase}<|im_end|>\n` +
    "<|im_start|>assistant\n<think>\n\n</think>\n\n"
  );
}

const nullable = (schema: object) => ({ anyOf: [schema, { type: "null" }] });

/** Exportado para a prova do experimento travar o formato da resposta igual ao app. */
export function answerSchemaFor(envelopeNames: string[]) {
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
            action: { enum: ["createExpense", "createTask", "unsupported"] },
            description: { type: "string" },
            amount: nullable({ type: "number" }),
            envelopeName: hasEnvelopes ? nullable({ enum: envelopeNames }) : { type: "null" },
            days: nullable({ type: "integer" }),
            time: nullable({ type: "string", pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" }),
            direction: nullable({ enum: ["expense", "income"] }),
            done: nullable({ type: "boolean" }),
          },
          required: [
            "sourceText",
            "action",
            "description",
            "amount",
            "envelopeName",
            "days",
            "time",
            "direction",
            "done",
          ],
        },
      },
    },
    required: ["items"],
  };
}

const toCents = (amountInReais: unknown) =>
  typeof amountInReais === "number" && amountInReais > 0 ? Math.round(amountInReais * 100) : null;

/** Um item como o modelo o escreve. Os campos que não valem para a ação vêm vazios. */
type ModelItem = {
  action?: unknown;
  sourceText?: unknown;
  description?: unknown;
  amount?: unknown;
  envelopeName?: unknown;
  days?: unknown;
  time?: unknown;
  direction?: unknown;
  done?: unknown;
};

/** Em cada ação, só os campos dela: o resto do que o modelo escreveu não entra no contrato. */
function toContractItem(item: ModelItem): unknown {
  const { action, sourceText } = item;
  if (action === "createExpense") {
    return {
      action,
      sourceText,
      description: item.description,
      amountInCents: toCents(item.amount),
      envelopeName: item.envelopeName ?? null,
    };
  }
  if (action === "createTask") {
    return {
      action,
      sourceText,
      title: item.description ?? "",
      days: item.days ?? null,
      time: item.time ?? null,
      done: item.done === true,
      amountInCents: toCents(item.amount),
      direction: item.direction ?? null,
    };
  }
  return { action, sourceText };
}

/** O modelo responde em reais; o contrato é em centavos. `null` quando nem dá para ler. */
function toContract(modelText: string): unknown {
  try {
    const answer: { items: ModelItem[] } = JSON.parse(modelText);
    return { items: answer.items.map(toContractItem) };
  } catch {
    return null;
  }
}

export function createModelPlanDrafter(engine: LanguageModelEngine): PlanDrafter {
  return {
    engine: "trained-model",
    async draftPlan({ phrase, today, envelopeNames }) {
      const modelText = await engine.complete({
        prompt: buildModelPrompt(phrase, today),
        answerSchema: answerSchemaFor(envelopeNames),
      });
      return toContract(modelText);
    },
  };
}
