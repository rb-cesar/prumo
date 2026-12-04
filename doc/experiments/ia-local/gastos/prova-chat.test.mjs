// node --test doc/experiments/ia-local/gastos/prova-chat.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { expectedItems, judgeChat, tallyFields } from "./pontuar-chat.mjs";
import { cases } from "./prova-chat.mjs";
import { dayOfMonthOf, weekdayOf } from "./treino/calendario.mjs";

const WEEKDAY_WORDS = [
  ["domingo", 0],
  ["segunda", 1],
  ["seg", 1],
  ["terça", 2],
  ["quarta", 3],
  ["quinta", 4],
  ["sexta", 5],
  ["sábado", 6],
];

describe("a prova do chat", () => {
  it("tem uns 150 casos, sem frase repetida no mesmo dia", () => {
    assert.ok(cases.length >= 140, String(cases.length));
    const keys = cases.map(({ hoje, frase }) => `${hoje}|${frase}`);
    assert.equal(new Set(keys).size, keys.length);
  });

  it("o dia da semana dito na frase bate com a data esperada", () => {
    let checked = 0;
    for (const { hoje, frase, itens } of cases) {
      const tasks = itens.filter((item) => item.acao === "tarefa" && item.dia !== null);
      if (itens.length !== 1 || tasks.length !== 1) continue;
      if (/amanh|hoje|ontem|daqui|depois de|dia \d/i.test(frase)) continue;
      const found = WEEKDAY_WORDS.filter(([word]) =>
        new RegExp(`(^|\\s)${word}(\\s|$|-)`, "i").test(frase),
      );
      if (found.length !== 1) continue;
      assert.equal(weekdayOf(tasks[0].dia), found[0][1], `${hoje} | ${frase}`);
      checked += 1;
    }
    assert.ok(checked >= 8, String(checked));
  });

  it("o dia do mês dito na frase bate com a data esperada", () => {
    let checked = 0;
    for (const { hoje, frase, itens } of cases) {
      const tasks = itens.filter((item) => item.acao === "tarefa" && item.dia !== null);
      const spoken = frase.match(/\b(?:dia|até dia) (\d{1,2})\b/);
      if (itens.length !== 1 || tasks.length !== 1 || spoken === null) continue;
      assert.equal(dayOfMonthOf(tasks[0].dia), Number(spoken[1]), `${hoje} | ${frase}`);
      checked += 1;
    }
    assert.ok(checked >= 15, String(checked));
  });

  it("nenhum prazo esperado fica no passado, a não ser o que já foi feito", () => {
    for (const { hoje, frase, itens } of cases) {
      for (const item of itens) {
        if (item.acao !== "tarefa" || item.dia === null || item.feito) continue;
        assert.ok(item.dia >= hoje, `${hoje} | ${frase}`);
      }
    }
  });

  it("o que já foi feito não fica no futuro", () => {
    for (const { hoje, frase, itens } of cases) {
      for (const item of itens) {
        if (item.acao === "tarefa" && item.feito && item.dia !== null) {
          assert.ok(item.dia <= hoje, `${hoje} | ${frase}`);
        }
      }
    }
  });

  it("hora só vem com dia, e sentido só com valor", () => {
    for (const { frase, itens } of cases) {
      for (const item of itens.filter((candidate) => candidate.acao === "tarefa")) {
        if (item.hora !== null) assert.notEqual(item.dia, null, frase);
        assert.equal(item.sentido === null, item.valor === null, frase);
      }
    }
  });

  it("tem de tudo: gasto, tarefa, já feita, não cria, vários, dia à frente e vencido", () => {
    const items = cases.flatMap(({ itens }) => itens);
    for (const kind of ["gasto", "tarefa", "fora"]) {
      assert.ok(
        items.some((item) => item.acao === kind),
        kind,
      );
    }
    assert.ok(items.some((item) => item.feito));
    assert.ok(cases.some(({ itens }) => itens.length > 1));
  });
});

describe("a nota por campo", () => {
  const expenseCase = {
    hoje: "2026-12-02",
    itens: [{ acao: "gasto", valor: 43, envelope: ["Mercado"] }],
  };
  const taskCase = {
    hoje: "2026-12-02",
    itens: [
      {
        acao: "tarefa",
        dia: "2026-12-04",
        hora: "14:30",
        valor: 450,
        sentido: "expense",
        feito: false,
      },
    ],
  };
  const rightTask = {
    action: "createTask",
    amount: 450,
    days: 2,
    time: "14:30",
    direction: "expense",
    done: false,
  };

  it("converte a data esperada em dias a partir de hoje", () => {
    assert.equal(expectedItems(taskCase)[0].dias, 2);
  });

  it("certa quando todos os campos batem", () => {
    const result = judgeChat(expectedItems(taskCase), [rightTask]);
    assert.equal(result.verdict, "certa");
    assert.ok(result.fields.every(({ right }) => right));
  });

  it("aponta o campo errado", () => {
    const result = judgeChat(expectedItems(taskCase), [{ ...rightTask, days: 3, time: null }]);
    assert.equal(result.verdict, "errada");
    assert.deepEqual(result.problems, ["dias", "hora"]);
  });

  it("gasto: valor e envelope; aceita mais de um envelope", () => {
    const wanted = expectedItems({
      ...expenseCase,
      itens: [{ acao: "gasto", valor: 43, envelope: ["Mercado", null] }],
    });
    const drafted = { action: "createExpense", amount: 43, envelopeName: null };
    assert.equal(judgeChat(wanted, [drafted]).verdict, "certa");
    assert.deepEqual(judgeChat(wanted, [{ ...drafted, amount: 44 }]).problems, ["valor"]);
    assert.deepEqual(judgeChat(wanted, [{ ...drafted, envelopeName: "Lazer" }]).problems, [
      "envelope",
    ]);
  });

  it("ação trocada, item a mais, item faltando e resposta inválida são erros", () => {
    const wanted = expectedItems(expenseCase);
    assert.match(
      judgeChat(wanted, [{ action: "unsupported" }]).problems[0],
      /ação errada \(createExpense → unsupported\)/,
    );
    assert.deepEqual(judgeChat(wanted, []).problems, ["item faltando"]);
    assert.deepEqual(
      judgeChat(wanted, [{ action: "unsupported" }, { action: "unsupported" }]).problems,
      ["item a mais"],
    );
    assert.deepEqual(judgeChat(wanted, null).problems, ["resposta inválida"]);
  });

  it("campos em branco no que não vale são ignorados", () => {
    const wanted = expectedItems({ hoje: "2026-12-02", itens: [{ acao: "fora" }] });
    assert.equal(
      judgeChat(wanted, [{ action: "unsupported", amount: 5, days: 3 }]).verdict,
      "certa",
    );
  });

  it("soma os acertos por campo", () => {
    const wanted = expectedItems(taskCase);
    const results = [
      judgeChat(wanted, [rightTask]),
      judgeChat(wanted, [{ ...rightTask, direction: "income" }]),
    ];
    const tally = tallyFields(results);
    assert.equal(tally["createTask.sentido"], "1/2");
    assert.equal(tally["createTask.dias"], "2/2");
  });
});
