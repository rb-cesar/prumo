import type { TextStreamPart, ToolSet } from "ai";
import { describe, expect, it } from "vitest";
import { cleanHistory, cleanReply } from "./clean-reply.ts";

async function shownBy(deltas: string[]): Promise<string> {
  const parts = [
    { type: "text-start", id: "1" },
    ...deltas.map((text) => ({ type: "text-delta", id: "1", text })),
    { type: "text-end", id: "1" },
  ] as TextStreamPart<ToolSet>[];
  const source = new ReadableStream<TextStreamPart<ToolSet>>({
    start(controller) {
      for (const part of parts) controller.enqueue(part);
      controller.close();
    },
  });
  let shown = "";
  const transform = cleanReply()({ tools: {}, stopStream: () => {} });
  for await (const part of source.pipeThrough(transform)) {
    if (part.type === "text-delta") shown += part.text;
  }
  return shown;
}

describe("cleanReply", () => {
  it("segura o raciocínio que chega aos pedaços", async () => {
    const deltas = [
      "<|chan",
      "nel>thought",
      "<|channel>thought<|",
      '"|>\n<channel|>',
      "Tarefa ",
      "criada.",
    ];

    expect(await shownBy(deltas)).toBe("Tarefa criada.");
  });

  it("deixa passar uma resposta limpa inteira", async () => {
    expect(await shownBy(["t", "udo ", "certo."])).toBe("tudo certo.");
  });
});

describe("cleanHistory", () => {
  it("limpa o que já estava guardado, sem tocar no pedido da pessoa", () => {
    const [asked, answered] = cleanHistory([
      { id: "1", role: "user", parts: [{ type: "text", text: "<channel|> o que é isso?" }] },
      { id: "2", role: "assistant", parts: [{ type: "text", text: "thought\n<channel|>Pronto." }] },
    ]);

    expect(asked?.parts).toEqual([{ type: "text", text: "<channel|> o que é isso?" }]);
    expect(answered?.parts).toEqual([{ type: "text", text: "Pronto." }]);
  });
});
