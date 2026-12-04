/**
 * Motor do chat com o modelo treinado: monta o texto como no treino e converte a resposta para o
 * contrato. Não sabe como o modelo roda: o motor de texto entra por parâmetro.
 */

import { AnswerFormat } from "./answer-format";
import { ModelPrompt } from "./model-prompt";
import type { PlanDrafter, PlanDraftRequest } from "./plan-drafter";

export type ModelCompletionRequest = {
  prompt: string;
  /** JSON Schema que trava o desenho da resposta. */
  answerSchema: object;
};

export type LanguageModelEngine = {
  /** Devolve o texto que o modelo escreveu, sem nenhuma garantia sobre ele. */
  complete(request: ModelCompletionRequest): Promise<string>;
};

export class ModelPlanDrafter implements PlanDrafter {
  readonly engine = "trained-model";
  private readonly model: LanguageModelEngine;

  constructor(model: LanguageModelEngine) {
    this.model = model;
  }

  async draftPlan({ phrase, today, envelopeNames }: PlanDraftRequest): Promise<unknown> {
    const format = new AnswerFormat(envelopeNames);
    const modelText = await this.model.complete({
      prompt: new ModelPrompt(phrase, today).toText(),
      answerSchema: format.toSchema(),
    });
    return format.read(modelText);
  }
}
