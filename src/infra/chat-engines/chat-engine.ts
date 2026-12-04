/** Qual motor o chat usa nesta versão do app. Por padrão, as regras. */

import type { PlanDrafterEngine } from "../../schemas/chat-request.schema";

/**
 * Onde o arquivo do modelo precisa estar no aparelho. Provisório, só para o teste: ele é copiado à
 * mão pelo USB, o que só funciona numa APK de depuração.
 */
export const DEVICE_MODEL_PATH = "/data/data/app.prumo/files/prumo-gastos.gguf";

/**
 * `VITE_CHAT_ENGINE=modelo` pede o modelo no aparelho (APK de teste); `servidor` pede o modelo no
 * `llama-server` do PC, para testar no navegador. Qualquer outro valor deixa as regras.
 */
export class ChatEngineChoice {
  private readonly requestedEngine: string | undefined;
  private readonly platform: string;

  constructor({
    requestedEngine,
    platform,
  }: {
    requestedEngine: string | undefined;
    platform: string;
  }) {
    this.requestedEngine = requestedEngine;
    this.platform = platform;
  }

  get engine(): PlanDrafterEngine {
    const canRunOnDevice = this.requestedEngine === "modelo" && this.platform === "android";
    const canRunOnPcServer = this.requestedEngine === "servidor" && this.platform === "web";
    return canRunOnDevice || canRunOnPcServer ? "trained-model" : "rules";
  }
}
