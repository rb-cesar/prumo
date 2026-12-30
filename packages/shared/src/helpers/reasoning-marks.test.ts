import { describe, expect, it } from "vitest";
import { visibleSoFar, withoutReasoning } from "./reasoning-marks.ts";

/* A resposta como apareceu no celular. */
const LEAKED =
  '<|channel>thought<|channel>thought<|"|>\n<channel|>Tarefa "Comprar pão" criada para amanhã às 09:00.';
const ANSWER = 'Tarefa "Comprar pão" criada para amanhã às 09:00.';

describe("withoutReasoning", () => {
  it("fica só com a resposta", () => {
    expect(withoutReasoning(LEAKED)).toBe(ANSWER);
    expect(withoutReasoning("thought\n<channel|>Pronto.")).toBe("Pronto.");
  });

  it("não mexe numa resposta limpa", () => {
    expect(withoutReasoning("Você tem 2 < 3 tarefas.")).toBe("Você tem 2 < 3 tarefas.");
  });

  it("não sobra nada quando só vieram as marcas", () => {
    expect(withoutReasoning("<|channel>thought")).toBe("");
  });
});

describe("visibleSoFar", () => {
  it("nunca mostra um pedaço de marca enquanto a resposta chega", () => {
    for (let length = 0; length <= LEAKED.length; length++) {
      expect(ANSWER.startsWith(visibleSoFar(LEAKED.slice(0, length)))).toBe(true);
    }
    expect(visibleSoFar(LEAKED)).toBe(ANSWER);
  });

  it("mostra a resposta limpa desde o começo", () => {
    expect(visibleSoFar("Tudo cer")).toBe("Tudo cer");
  });
});
