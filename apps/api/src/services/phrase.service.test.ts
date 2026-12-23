import { describe, expect, it } from "vitest";
import { PhraseService } from "./phrase.service.ts";

const phraseService = new PhraseService();

describe("PhraseService.mentionsAnotherDay", () => {
  it.each([
    "ontem gastei 30",
    "anteontem paguei a luz",
    "sábado fui ao cinema, 40",
    "paguei dia 10",
  ])("percebe outro dia em '%s'", (phrase) => {
    expect(phraseService.mentionsAnotherDay(phrase)).toBe(true);
  });

  it.each(["paguei 45 no mercado", "gastei 15 hoje"])("não vê outro dia em '%s'", (phrase) => {
    expect(phraseService.mentionsAnotherDay(phrase)).toBe(false);
  });
});

describe("PhraseService.writtenAmounts", () => {
  it.each([
    ["paguei 45 no mercado e 40 no cinema", [4500, 4000]],
    ["deu R$ 1.200,50", [120050]],
    ["gastei 12,5 na padaria.", [1250]],
    ["dia 10 paguei 80, às 6 da tarde, em 26/11", [8000]],
    ["peguei um no 99 por 18", [1800]],
    ["comprei 2kg de carne por 70", [7000]],
    ["não falei valor", []],
  ])("lê os valores de '%s'", (phrase, amounts) => {
    expect(phraseService.writtenAmounts(phrase)).toEqual(amounts);
  });
});
