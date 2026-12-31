import type { TextStreamPart, ToolSet } from "ai";
import { describe, expect, it } from "vitest";
import { announceReactions, cleanHistory, cleanReply } from "./clean-reply.ts";

async function shownBy(deltas: string[], reactions: string[] = []): Promise<string> {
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
  const transform = cleanReply((reaction) => reactions.push(reaction))({
    tools: {},
    stopStream: () => {},
  });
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

  it("tira do texto a marca de reação, mesmo partida, e conta uma vez só", async () => {
    const reactions: string[] = [];
    const deltas = ["[[hap", "py]] Pronto.", " [", "[worried]] A luz venceu."];

    expect(await shownBy(deltas, reactions)).toBe("Pronto. A luz venceu.");
    expect(reactions).toEqual(["happy", "worried"]);
  });
});

describe("announceReactions", () => {
  it("manda a lista antes do trecho que vem depois dela, sempre com o mesmo id", async () => {
    const reactions = ["happy" as const];
    const source = new ReadableStream({
      start(controller) {
        controller.enqueue({ type: "text-delta", id: "1", delta: "Oi." });
        controller.enqueue({ type: "text-end", id: "1" });
        controller.close();
      },
    });
    const chunks = [];
    for await (const chunk of source.pipeThrough(announceReactions(reactions))) chunks.push(chunk);

    expect(chunks.map(({ type }) => type)).toEqual(["data-emotions", "text-delta", "text-end"]);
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
