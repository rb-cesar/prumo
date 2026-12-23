// Só frases inventadas: as de verdade ficam fora do repositório.
import { describe, expect, it } from "vitest";
import type { Phrase } from "../../shared/phrases.ts";
import { phraseFromChat } from "./chat-phrases.ts";
import { codeVariants, keepsAnchors } from "./variants.ts";

const chatEntry = {
  id: "0b0b0b0b-0000-4000-8000-000000000001",
  phrase: "paguei 30 de pão e ligar pra Ana amanhã às 18h",
  sentOn: "2026-12-02",
  reply: {
    items: [
      {
        action: "createExpense",
        sourceText: "paguei 30 de pão",
        description: "Pão",
        amountInCents: 3500,
        envelopeName: null,
      },
      {
        action: "createTask",
        sourceText: "ligar pra Ana amanhã às 18h",
        title: "Ligar",
        days: null,
        time: null,
        done: false,
        amountInCents: null,
        direction: null,
      },
    ],
  },
  review: {
    outcome: "confirmed" as const,
    cards: [{ description: "Pão", amountInCents: 3000, envelopeName: "Mercado", wasMarked: true }],
    tasks: [
      {
        title: "Ligar para Ana",
        dueDate: "2026-12-03",
        dueTime: "18:00",
        amountInCents: null,
        direction: "expense" as const,
        isDone: false,
        wasMarked: true,
      },
    ],
  },
};

describe("gabarito vindo do chat", () => {
  it("vale o que foi corrigido nos cartões", () => {
    const { itens, hint } = phraseFromChat(chatEntry);
    expect(itens[0]).toMatchObject({ amount: 30, envelopeName: "Mercado" });
    expect(itens[1]).toMatchObject({ description: "Ligar para Ana", days: 1, time: "18:00" });
    expect(hint).toBeNull();
  });

  it("avisa quando a correção da tarefa não foi guardada", () => {
    const review = { ...chatEntry.review, tasks: null };
    expect(phraseFromChat({ ...chatEntry, review }).hint).toMatch("palpite");
  });
});

describe("variantes por código", () => {
  const phrase: Phrase = { ...phraseFromChat(chatEntry), use: "treino" };

  it("a resposta muda junto com a frase", () => {
    const variants = codeVariants(phrase, [], 12);
    expect(variants.length).toBeGreaterThan(5);
    for (const { frase, itens } of variants) {
      for (const item of itens) {
        expect(frase).toContain(item.sourceText);
        if (item.amount !== null) {
          const [whole] = item.amount.toFixed(2).split(".");
          expect(frase).toContain(whole);
        }
        if (item.time) expect(frase).toContain(item.time.slice(0, 2));
      }
    }
  });

  it("não gera o que se parece com a prova", () => {
    expect(codeVariants(phrase, [phrase.frase], 12).map((v) => v.frase)).not.toContain(
      phrase.frase,
    );
  });

  it("recusa reescrita que troca número ou dia", () => {
    expect(keepsAnchors("paguei 30 amanhã", "amanhã paguei 30")).toBe(true);
    expect(keepsAnchors("paguei 30 amanhã", "paguei 31 amanhã")).toBe(false);
    expect(keepsAnchors("paguei 30 amanhã", "paguei 30 hoje")).toBe(false);
  });
});
