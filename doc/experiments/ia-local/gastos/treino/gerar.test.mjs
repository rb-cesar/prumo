// node --test doc/experiments/ia-local/gastos/treino/gerar.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { similarity } from "../pontuar.mjs";
import { createRandom, generateDataset, LEAK_THRESHOLD } from "./gerar.mjs";
import { numberInWords, randomAmount } from "./valores.mjs";

const { ajuste, prova, dono } = JSON.parse(
  readFileSync(new URL("../frases.json", import.meta.url), "utf8"),
);
const measuredPhrases = [...ajuste, ...prova, ...dono].map((measured) => measured.frase);
const dataset = generateDataset({ seed: 1, count: 600, measuredPhrases });
const items = dataset.flatMap((example) => example.itens);

describe("valores ditos", () => {
  const cases = [
    [7, "sete"],
    [45, "quarenta e cinco"],
    [100, "cem"],
    [120, "cento e vinte"],
    [1000, "mil"],
    [1200, "mil e duzentos"],
    [1250, "mil duzentos e cinquenta"],
    [2005, "dois mil e cinco"],
  ];
  for (const [number, words] of cases) {
    it(words, () => assert.equal(numberInWords(number), words));
  }

  it("o valor em reais nunca tem mais que centavos", () => {
    const random = createRandom(3);
    for (let draw = 0; draw < 500; draw += 1) {
      const { reais } = randomAmount(random);
      assert.ok(Math.abs(reais * 100 - Math.round(reais * 100)) < 1e-6, String(reais));
    }
  });
});

describe("dados de treino", () => {
  it("a mesma semente gera os mesmos dados", () => {
    assert.deepEqual(generateDataset({ seed: 1, count: 600, measuredPhrases }), dataset);
  });

  it("entrega a quantidade pedida, sem frase repetida", () => {
    assert.equal(dataset.length, 600);
    assert.equal(new Set(dataset.map((example) => example.frase)).size, 600);
  });

  it("o trecho de origem de cada item está na frase", () => {
    for (const { frase, itens } of dataset) {
      for (const item of itens) {
        assert.ok(
          frase.toLowerCase().includes(item.sourceText.toLowerCase()),
          `${item.sourceText} | ${frase}`,
        );
      }
    }
  });

  it("o que não é gasto vai sem descrição, valor e envelope", () => {
    for (const item of items.filter((candidate) => candidate.action === "unsupported")) {
      assert.deepEqual([item.description, item.amount, item.envelopeName], ["", null, null]);
    }
  });

  it("só usa os envelopes das instruções", () => {
    const instructions = readFileSync(new URL("../instrucoes.txt", import.meta.url), "utf8");
    for (const name of new Set(items.map((item) => item.envelopeName).filter(Boolean))) {
      assert.ok(instructions.includes(`${name} (`), name);
    }
  });

  it("nenhuma frase copia uma frase medida", () => {
    const leaked = dataset.filter(({ frase }) =>
      measuredPhrases.some((measured) => similarity(measured, frase) > LEAK_THRESHOLD),
    );
    assert.deepEqual(leaked, []);
  });

  it("descarta a frase que copia uma medida", () => {
    const [first] = dataset;
    const filtered = generateDataset({ seed: 1, count: 600, measuredPhrases: [first.frase] });
    assert.ok(filtered.every((example) => example.frase !== first.frase));
  });
});
