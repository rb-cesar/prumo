// node --test apps/ai/treino/prova/pontuar.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { judge } from "./pontuar.mjs";
import { mostSimilar, similarity } from "./semelhanca.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));

const market = { valor: 45.9, envelope: ["Mercado"] };
const card = (amountInCents, envelopeName) => ({ amountInCents, envelopeName });

describe("judge", () => {
  const cases = [
    ["tudo como deveria", [market], [card(4590, "Mercado")], "certa", []],
    ["nada a registrar e nenhum cartão", [], [], "certa", []],
    [
      "qualquer envelope aceito",
      [{ valor: 8, envelope: [null, "Lazer"] }],
      [card(800, null)],
      "certa",
      [],
    ],
    [
      "valor que faltou preencher",
      [market],
      [card(null, "Mercado")],
      "incompleta",
      ["valor em branco"],
    ],
    [
      "envelope que faltou preencher",
      [market],
      [card(4590, null)],
      "incompleta",
      ["envelope em branco"],
    ],
    ["valor errado", [market], [card(4500, "Mercado")], "errada", ["valor errado"]],
    ["envelope errado", [market], [card(4590, "Lazer")], "errada", ["envelope errado"]],
    [
      "valor inventado",
      [{ valor: null, envelope: ["Saúde"] }],
      [card(100, "Saúde")],
      "errada",
      ["valor inventado"],
    ],
    ["cartão para o que não é gasto", [], [card(100, null)], "errada", ["cartão a mais"]],
    ["gasto que sumiu", [market], [], "errada", ["cartão faltando"]],
  ];

  for (const [name, expected, drafted, verdict, problems] of cases) {
    it(name, () => assert.deepEqual(judge(expected, drafted), { verdict, problems }));
  }
});

describe("frases parecidas", () => {
  it("ignora acento, maiúscula e o número dito", () => {
    assert.ok(similarity("Paguei 45 no açougue", "paguei 9 no acougue") > 0.99);
  });

  it("traz as mais parecidas, com a melhor por último", () => {
    const examples = [
      { frase: "fui ao teatro" },
      { frase: "paguei 10 na farmácia" },
      { frase: "paguei a luz" },
    ];

    const chosen = mostSimilar("paguei 30 na farmácia", examples, 2).map(
      (example) => example.frase,
    );

    assert.deepEqual(chosen, ["paguei a luz", "paguei 10 na farmácia"]);
  });
});

describe("a prova não vaza para os exemplos", () => {
  const { ajuste, prova, dono } = read("./frases.json");
  const { fixos, banco } = read("./exemplos.json");

  it("nenhuma frase medida aparece nos exemplos", () => {
    const taught = [...fixos, ...banco].map((example) => example.frase);
    const leaked = [...ajuste, ...prova, ...dono].filter((measured) =>
      taught.some((frase) => similarity(frase, measured.frase) > 0.95),
    );

    assert.deepEqual(leaked, []);
  });
});
