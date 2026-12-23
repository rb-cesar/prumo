import { AnswerFormat } from "./answer-format.ts";
import { ModelPrompt } from "./model-prompt.ts";
import type { PlanDrafter, PlanDraftRequest, PlanDraftResult } from "./plan-drafter.ts";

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
  private readonly model: LanguageModelEngine;

  constructor(model: LanguageModelEngine) {
    this.model = model;
  }

  async draftPlan({ phrase, today, envelopeNames }: PlanDraftRequest): Promise<PlanDraftResult> {
    const format = new AnswerFormat(envelopeNames);
    const modelText = await this.model.complete({
      prompt: new ModelPrompt(phrase, today).toText(),
      answerSchema: format.toSchema(),
    });
    return { engine: "trained-model", response: format.read(modelText) };
  }
}
