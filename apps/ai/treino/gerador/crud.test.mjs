// node --test apps/ai/treino/gerador/crud.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateDataset } from "./gerar.mjs";
import { randomCrudExample } from "./mistura-crud.mjs";

const options = { seed: 1, count: 1500, measuredPhrases: [], makeExample: randomCrudExample };
const dataset = generateDataset(options);
const items = dataset.flatMap((example) => example.itens);
const CHANGEABLE = [
  "title",
  "days",
  "time",
  "amount",
  "direction",
  "done",
  "priority",
  "milestone",
];

describe("dados de CRUD", () => {
  it("a mesma semente gera os mesmos dados", () => {
    assert.deepEqual(generateDataset(options), dataset);
  });

  it("tem todas as operações", () => {
    assert.deepEqual([...new Set(items.map((item) => item.action))].sort(), [
      "createExpense",
      "createMilestone",
      "createTask",
      "delete",
      "find",
      "unsupported",
      "update",
    ]);
  });

  it("o trecho de origem de cada item está na frase", () => {
    for (const { frase, itens } of dataset) {
      for (const item of itens) {
        assert.ok(frase.toLowerCase().includes(item.sourceText.toLowerCase()), frase);
      }
    }
  });

  it("só mudar tem changes, e só com campos que se mudam", () => {
    for (const item of items) {
      assert.equal("changes" in item, item.action === "update");
      for (const field of Object.keys(item.changes ?? {})) assert.ok(CHANGEABLE.includes(field));
    }
  });

  it("apagar sempre diz o quê", () => {
    for (const { target } of items.filter((item) => item.action === "delete")) {
      assert.notEqual(target.name, "");
    }
  });
});
