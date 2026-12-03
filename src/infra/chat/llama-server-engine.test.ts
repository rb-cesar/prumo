import { describe, expect, it } from "vitest";
import { createLlamaServerEngine } from "./llama-server-engine";

const request = { prompt: "texto do treino", answerSchema: { type: "object" } };

function answerWith(status: number, body: unknown) {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const fetchFn = async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify(body), { status });
  };
  return { calls, fetchFn };
}

describe("createLlamaServerEngine", () => {
  it("devolve o texto que o servidor escreveu", async () => {
    const { fetchFn } = answerWith(200, { content: '{"items":[]}' });

    const text = await createLlamaServerEngine({ fetchFn }).complete(request);

    expect(text).toBe('{"items":[]}');
  });

  it("manda o mesmo pedido do plugin: o texto, o formato travado e a resposta sem sorteio", async () => {
    const { calls, fetchFn } = answerWith(200, { content: "{}" });

    await createLlamaServerEngine({ baseUrl: "http://127.0.0.1:9000", fetchFn }).complete(request);

    expect(calls).toEqual([
      {
        url: "http://127.0.0.1:9000/completion",
        body: {
          prompt: "texto do treino",
          json_schema: { type: "object" },
          temperature: 0,
          top_k: 1,
          n_predict: 600,
          stop: ["<|im_end|>"],
          cache_prompt: true,
        },
      },
    ]);
  });

  it("usa o endereço padrão do llama-server", async () => {
    const { calls, fetchFn } = answerWith(200, { content: "{}" });

    await createLlamaServerEngine({ fetchFn }).complete(request);

    expect(calls[0]?.url).toBe("http://127.0.0.1:8080/completion");
  });

  it("uma resposta de erro do servidor vira erro", async () => {
    const { fetchFn } = answerWith(500, { error: "falhou" });

    await expect(createLlamaServerEngine({ fetchFn }).complete(request)).rejects.toThrow(
      "O llama-server respondeu 500.",
    );
  });

  it("uma resposta sem texto vira erro", async () => {
    const { fetchFn } = answerWith(200, { outra: "coisa" });

    await expect(createLlamaServerEngine({ fetchFn }).complete(request)).rejects.toThrow(
      "não devolveu texto",
    );
  });

  it("com o servidor desligado, o erro de rede continua sendo lançado", async () => {
    const fetchFn = async () => {
      throw new TypeError("Failed to fetch");
    };

    await expect(createLlamaServerEngine({ fetchFn }).complete(request)).rejects.toThrow(
      "Failed to fetch",
    );
  });
});
