import { describe, expect, it } from "vitest";
import { parseMarkdown, plainOf, shownOf } from "./markdown";

const REPLY = "Tarefa **Comprar pão** criada para amanhã.";

describe("markdown", () => {
  it("separa o negrito sem deixar os asteriscos", () => {
    const [block] = parseMarkdown(REPLY);

    expect(block?.runs).toEqual([
      { text: "Tarefa ", styles: [] },
      { text: "Comprar pão", styles: ["bold"] },
      { text: " criada para amanhã.", styles: [] },
    ]);
  });

  it("nunca mostra uma marca enquanto a resposta chega", () => {
    const final = plainOf(parseMarkdown(REPLY));
    for (let length = 0; length <= REPLY.length; length++) {
      const shown = plainOf(parseMarkdown(REPLY.slice(0, length)));

      expect(shown).not.toContain("*");
      expect(final.startsWith(shown)).toBe(true);
    }
  });

  it("entende lista e título, e não confunde uma conta com itálico", () => {
    const blocks = parseMarkdown("## Hoje\n- **Luz**\n2. Água\nSão 2 * 3 reais e *só*.");

    expect(blocks.map(({ kind, marker }) => [kind, marker])).toEqual([
      ["heading", ""],
      ["item", "•"],
      ["item", "2."],
      ["paragraph", ""],
    ]);
    expect(plainOf(blocks)).toBe("Hoje\nLuz\nÁgua\nSão 2 * 3 reais e só.");
  });

  it("mostra só o que já foi escrito, com o que está surgindo à parte", () => {
    const blocks = parseMarkdown("**Luz**\nÁgua");

    const shown = shownOf(blocks, 2, [{ key: 2, text: "z\nÁ", opacity: 0.5 }]);

    expect(shown.map((block) => block.spans.map((span) => [span.text, span.opacity]))).toEqual([
      [
        ["Lu", 1],
        ["z", 0.5],
      ],
      [["Á", 0.5]],
    ]);
  });
});
