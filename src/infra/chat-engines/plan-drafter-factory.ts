import { Capacitor } from "@capacitor/core";
import { ChatEngineChoice, DEVICE_MODEL_PATH } from "./chat-engine";
import { LlamaEngine, loadLlamaFromPlugin } from "./llama-engine";
import { LlamaServerEngine } from "./llama-server-engine";
import { ModelPlanDrafter } from "./model-plan-drafter";
import type { PlanDrafter } from "./plan-drafter";
import { RulesPlanDrafter } from "./rules-plan-drafter";

/**
 * Escolhe quem monta o plano do chat. O modelo treinado só entra quando pedido: na APK de teste, gerada
 * com VITE_CHAT_ENGINE=modelo, ou no navegador do PC, com VITE_CHAT_ENGINE=servidor e o `llama-server`
 * aberto.
 */
export class PlanDrafterFactory {
  create(): PlanDrafter {
    const platform = Capacitor.getPlatform();
    const engine = new ChatEngineChoice({
      requestedEngine: import.meta.env.VITE_CHAT_ENGINE,
      platform,
    }).engine;
    if (engine === "rules") return new RulesPlanDrafter();
    const modelEngine =
      platform === "android"
        ? new LlamaEngine({ modelPath: DEVICE_MODEL_PATH, loadModel: loadLlamaFromPlugin })
        : new LlamaServerEngine({ baseUrl: import.meta.env.VITE_LLAMA_SERVER_URL });
    return new ModelPlanDrafter(modelEngine);
  }
}
