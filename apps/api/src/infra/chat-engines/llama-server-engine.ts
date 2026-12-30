import type { LanguageModelEngine, ModelCompletionRequest } from "./model-plan-drafter.ts";

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

const LONGEST_ANSWER_TOKENS = 600;

/** O llama-server do llama.cpp, no PC ou publicado. */
export class LlamaServerEngine implements LanguageModelEngine {
  private readonly baseUrl: string;
  private readonly apiKey: string | null;
  private readonly timeoutInMs: number;
  private readonly fetchFn: FetchLike;

  constructor({
    baseUrl,
    apiKey = null,
    timeoutInMs,
    fetchFn = (url, init) => fetch(url, init),
  }: {
    baseUrl: string;
    apiKey?: string | null;
    timeoutInMs: number;
    fetchFn?: FetchLike | undefined;
  }) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.apiKey = apiKey;
    this.timeoutInMs = timeoutInMs;
    this.fetchFn = fetchFn;
  }

  async complete({ prompt, answerSchema }: ModelCompletionRequest): Promise<string> {
    const { fetchFn, apiKey } = this;
    const authorization: Record<string, string> =
      apiKey === null ? {} : { Authorization: `Bearer ${apiKey}` };
    const response = await fetchFn(`${this.baseUrl}/completion`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authorization },
      signal: AbortSignal.timeout(this.timeoutInMs),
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
