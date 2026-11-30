import { describe, expect, it } from "vitest";
import { createLlamaEngine, type LoadedLlama } from "./llama-engine";

type CompletionOptions = Parameters<LoadedLlama["completion"]>[0];

function createFakeLoader(options: { failures?: number } = {}) {
  let remainingFailures = options.failures ?? 0;
  const loadedPaths: string[] = [];
  const completions: CompletionOptions[] = [];
  return {
    loadedPaths,
    completions,
    async loadModel({ model }: { model: string }): Promise<LoadedLlama> {
      loadedPaths.push(model);
      if (remainingFailures > 0) {
        remainingFailures -= 1;
        throw new Error("Failed to load model");
      }
      return {
        async completion(completionOptions) {
          completions.push(completionOptions);
          return { text: '{"items":[]}' };
        },
      };
    },
  };
}

const request = { prompt: "texto", answerSchema: { type: "object" } };

describe("createLlamaEngine", () => {
  it("só carrega o modelo no primeiro pedido, e uma vez só", async () => {
    const loader = createFakeLoader();
    const engine = createLlamaEngine({ modelPath: "/modelo.gguf", loadModel: loader.loadModel });
    expect(loader.loadedPaths).toEqual([]);

    await Promise.all([engine.complete(request), engine.complete(request)]);
    await engine.complete(request);

    expect(loader.loadedPaths).toEqual(["/modelo.gguf"]);
  });

  it("responde sem sorteio, com o formato travado e parando no fim da resposta", async () => {
    const loader = createFakeLoader();
    const engine = createLlamaEngine({ modelPath: "/modelo.gguf", loadModel: loader.loadModel });

    expect(await engine.complete(request)).toBe('{"items":[]}');
    expect(loader.completions[0]).toMatchObject({
      prompt: "texto",
      json_schema: '{"type":"object"}',
      temperature: 0,
      top_k: 1,
      stop: ["<|im_end|>"],
    });
  });

  it("se o carregamento falhar, o pedido seguinte tenta de novo", async () => {
    const loader = createFakeLoader({ failures: 1 });
    const engine = createLlamaEngine({ modelPath: "/modelo.gguf", loadModel: loader.loadModel });

    await expect(engine.complete(request)).rejects.toThrow("Failed to load model");

    expect(await engine.complete(request)).toBe('{"items":[]}');
    expect(loader.loadedPaths).toHaveLength(2);
  });
});
