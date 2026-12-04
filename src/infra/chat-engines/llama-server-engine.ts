/**
 * Roda o modelo pelo `llama-server` do llama.cpp, que está no PC. Serve só para testar o chat com a IA
 * de verdade no navegador, durante o desenvolvimento: no celular quem roda é o plugin (`llama-engine.ts`).
 * Faz o mesmo pedido do plugin, para a resposta ser a mesma.
 */

import type { LanguageModelEngine, ModelCompletionRequest } from "./model-plan-drafter";

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** Onde o `llama-server` escuta quando é aberto sem `--port`. */
export const DEFAULT_LLAMA_SERVER_URL = "http://127.0.0.1:8080";

const LONGEST_ANSWER_TOKENS = 600;

export class LlamaServerEngine implements LanguageModelEngine {
  private readonly baseUrl: string;
  private readonly fetchFn: FetchLike;

  constructor({
    baseUrl = DEFAULT_LLAMA_SERVER_URL,
    fetchFn = (url, init) => fetch(url, init),
  }: {
    baseUrl?: string;
    fetchFn?: FetchLike;
  } = {}) {
    this.baseUrl = baseUrl;
    this.fetchFn = fetchFn;
  }

  async complete({ prompt, answerSchema }: ModelCompletionRequest): Promise<string> {
    const { fetchFn } = this;
    const response = await fetchFn(`${this.baseUrl}/completion`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        json_schema: answerSchema,
        temperature: 0,
        top_k: 1,
        n_predict: LONGEST_ANSWER_TOKENS,
        stop: ["<|im_end|>"],
        cache_prompt: true,
      }),
    });
    if (!response.ok) throw new Error(`O llama-server respondeu ${response.status}.`);
    const body: unknown = await response.json();
    const content = (body as { content?: unknown } | null)?.content;
    if (typeof content !== "string") throw new Error("O llama-server não devolveu texto.");
    return content;
  }
}
