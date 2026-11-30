/** Qual motor o chat usa nesta versão do app. Por padrão, as regras. */

import type { PlanDrafterEngine } from "./plan-drafter";

/**
 * Onde o arquivo do modelo precisa estar no aparelho. Provisório, só para o teste: ele é copiado à
 * mão pelo USB, o que só funciona numa APK de depuração.
 */
export const DEVICE_MODEL_PATH = "/data/data/app.prumo/files/prumo-gastos.gguf";

export function chooseChatEngine({
  requestedEngine,
  platform,
}: {
  requestedEngine: string | undefined;
  platform: string;
}): PlanDrafterEngine {
  const asksForTrainedModel = requestedEngine === "modelo";
  const canRunOnDevice = platform === "android";
  return asksForTrainedModel && canRunOnDevice ? "trained-model" : "rules";
}
