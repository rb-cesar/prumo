// node --test apps/ai/treino/gerador/gerar.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { similarity } from "../prova/semelhanca.mjs";
import { describeToday } from "./calendario.mjs";
import { generateDataset, LEAK_THRESHOLD } from "./gerar.mjs";
import { createRandom } from "./sorteio.mjs";
import { numberInWords, randomAmount } from "./valores.mjs";

const { ajuste, prova, dono } = JSON.parse(
  readFileSync(new URL("../prova/frases.json", import.meta.url), "utf8"),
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

  it("todo item tem os mesmos campos, na ordem do formato travado", () => {
    for (const item of items) {
      assert.deepEqual(Object.keys(item), [
        "sourceText",
        "action",
        "description",
        "amount",
        "envelopeName",
        "days",
        "time",
        "direction",
        "done",
      ]);
    }
  });

  it("o que não cria nada vai todo em branco", () => {
    const unsupported = items.filter((item) => item.action === "unsupported");
    assert.ok(unsupported.length > 50);
    for (const { action, sourceText, ...blank } of unsupported) {
      assert.deepEqual(Object.values(blank), ["", null, null, null, null, null, null]);
    }
  });

  it("o gasto não tem dias, hora, sentido nem se já foi feito", () => {
    for (const item of items.filter((candidate) => candidate.action === "createExpense")) {
      assert.deepEqual([item.days, item.time, item.direction, item.done], [null, null, null, null]);
    }
  });

  it("a tarefa tem título, sem envelope; hora só com dia; sentido só com valor", () => {
    const tasks = items.filter((candidate) => candidate.action === "createTask");
    assert.ok(tasks.length > 150);
    for (const task of tasks) {
      assert.ok(task.description.trim() !== "", task.sourceText);
      assert.equal(task.envelopeName, null);
      assert.ok(task.days === null || Number.isInteger(task.days), task.sourceText);
      assert.ok(task.time === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(task.time), task.sourceText);
      if (task.time !== null) assert.notEqual(task.days, null, task.sourceText);
      assert.equal(task.direction === null, task.amount === null, task.sourceText);
      assert.equal(typeof task.done, "boolean", task.sourceText);
    }
  });

  it("o que já foi feito nunca tem dia à frente; o que ainda vai ser feito nunca tem dia atrás sem ter vencido", () => {
    const tasks = items.filter((candidate) => candidate.action === "createTask");
    const done = tasks.filter((task) => task.done);
    assert.ok(done.length > 25);
    for (const task of done) assert.ok(task.days === null || task.days <= 0, task.sourceText);
    for (const task of tasks.filter((candidate) => !candidate.done && candidate.days < 0)) {
      assert.match(task.sourceText.toLowerCase(), /venceu/, task.sourceText);
    }
  });

  it("dinheiro que já entrou é tarefa concluída a receber", () => {
    const received = items.filter(
      (item) =>
        /\b(recebi|me pagou|vendi)\b/.test(item.sourceText.toLowerCase()) && item.amount !== null,
    );
    assert.ok(received.length > 4);
    for (const item of received) {
      assert.deepEqual(
        [item.action, item.done, item.direction],
        ["createTask", true, "income"],
        item.sourceText,
      );
    }
  });

  it("a duração de uma tarefa fica no título e não vira valor", () => {
    const withDuration = items.filter((item) =>
      /\b\d+ (minutos|quilômetros|páginas)\b/.test(item.sourceText),
    );
    assert.ok(withDuration.length > 5);
    for (const item of withDuration) assert.equal(item.amount, null, item.sourceText);
  });

  it("tem tarefa de todo jeito: com hora, vencida, a receber, sem prazo", () => {
    const tasks = items.filter((candidate) => candidate.action === "createTask");
    assert.ok(tasks.some((task) => task.days === 0 && task.time !== null));
    assert.ok(tasks.some((task) => task.days < 0));
    assert.ok(tasks.some((task) => task.direction === "income"));
    assert.ok(tasks.some((task) => task.direction === "expense"));
    assert.ok(tasks.some((task) => task.days === null && task.time === null));
    assert.ok(tasks.some((task) => task.days > 6));
  });

  it("tarefas, gastos e o que não cria aparecem em proporções que o modelo aprende", () => {
    const share = (action) => items.filter((item) => item.action === action).length / items.length;
    assert.ok(share("createTask") > 0.25 && share("createTask") < 0.5, String(share("createTask")));
    assert.ok(share("createExpense") > 0.35 && share("createExpense") < 0.6);
    assert.ok(share("unsupported") > 0.08 && share("unsupported") < 0.25);
  });

  it("cada frase diz em que dia foi escrita, num intervalo de três anos", () => {
    for (const { hoje } of dataset) {
      assert.ok(hoje >= "2026-01-01" && hoje <= "2028-12-31", hoje);
      assert.equal(describeToday(hoje).split(", ").length, 2);
    }
    assert.ok(new Set(dataset.map(({ hoje }) => hoje)).size > 300);
  });

  it("só usa os envelopes das instruções", () => {
    const instructions = readFileSync(new URL("../prova/instrucoes.txt", import.meta.url), "utf8");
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
