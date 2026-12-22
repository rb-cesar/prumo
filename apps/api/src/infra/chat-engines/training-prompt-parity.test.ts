import { describeFullDate } from "@prumo/shared/helpers/day-labels";
import { describe, expect, it } from "vitest";
import {
  describeToday,
  userMessage,
} from "../../../../../doc/experiments/ia-local/gastos/treino/calendario.mjs";
import { ModelPrompt } from "./model-prompt.ts";

/** Os dados de treino saem de um gerador à parte: o texto da data precisa ser o mesmo que o app manda. */
describe("o texto do treino e o do app", () => {
  it("dizem a data de hoje do mesmo jeito, em todos os dias de três anos", () => {
    const days = Array.from({ length: 1096 }, (_, offset) =>
      new Date(Date.UTC(2026, 0, 1 + offset)).toISOString().slice(0, 10),
    );

    expect(days.map(describeToday)).toEqual(days.map(describeFullDate));
  });

  it("a mensagem da pessoa do treino é a que o app põe no pedido ao modelo", () => {
    const prompt = new ModelPrompt("ligar pro banco amanhã", "2026-12-02").toText();

    expect(prompt).toContain(
      `<|im_start|>user\n${userMessage("2026-12-02", "ligar pro banco amanhã")}<|im_end|>`,
    );
  });
});
