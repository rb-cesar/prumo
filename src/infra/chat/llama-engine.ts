/**
 * Roda o modelo no aparelho pelo plugin do llama.cpp. É a borda: carrega o arquivo e pede o texto.
 * Experimento (doc/experiments/ia-local/gastos/plugin.md): só entra na APK de teste.
 */

import type { LanguageModelEngine, ModelCompletionRequest } from "./model-plan-drafter";

export type LoadedLlama = {
  completion(options: {
    prompt: string;
    json_schema: string;
    temperature: number;
    top_k: number;
    n_predict: number;
    stop: string[];
  }): Promise<{ text: string }>;
};

export type LlamaLoader = (options: {
  model: string;
  n_ctx: number;
  n_threads: number;
  use_mmap: boolean;
}) => Promise<LoadedLlama>;

/** O texto lido e a resposta cabem com folga. */
const CONTEXT_TOKENS = 2048;
/** Os núcleos mais fortes do aparelho de teste, como na medida fora do app. */
const THREADS = 4;
const LONGEST_ANSWER_TOKENS = 600;

/** O plugin só é carregado quando o motor é usado. */
export const loadLlamaFromPlugin: LlamaLoader = async (options) => {
  const { LlamaContext } = await import("@cantoo/capacitor-llama");
  return LlamaContext.from(options);
};

export class LlamaEngine implements LanguageModelEngine {
  private readonly modelPath: string;
  private readonly loadModel: LlamaLoader;
  private loading: Promise<LoadedLlama> | null = null;

  constructor({ modelPath, loadModel }: { modelPath: string; loadModel: LlamaLoader }) {
    this.modelPath = modelPath;
    this.loadModel = loadModel;
  }

  async complete({ prompt, answerSchema }: ModelCompletionRequest): Promise<string> {
    const llama = await this.loadedModel();
    const result = await llama.completion({
      prompt,
      json_schema: JSON.stringify(answerSchema),
      temperature: 0,
      top_k: 1,
      n_predict: LONGEST_ANSWER_TOKENS,
      stop: ["<|im_end|>"],
    });
    return result.text;
  }

  /** Um carregamento só; se falhar, o próximo pedido tenta de novo. */
  private loadedModel(): Promise<LoadedLlama> {
    this.loading ??= this.loadModel({
      model: this.modelPath,
      n_ctx: CONTEXT_TOKENS,
      n_threads: THREADS,
      use_mmap: true,
    }).catch((error: unknown) => {
      this.loading = null;
      throw error;
    });
    return this.loading;
  }
}
