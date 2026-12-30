// node --test apps/ai/treino/prova/prova-crud.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dayOfMonthOf } from "../gerador/calendario.mjs";
import { expectedItems, judgeChat } from "./pontuar-chat.mjs";
import { creationCasesForCrud, crudCases } from "./prova-crud.mjs";

/** A resposta que o modelo daria se acertasse tudo. */
const perfectAnswer = (item) => ({
  action: item.action,
  target: {
    type: item.tipo,
    name: item.nome,
    days: item.dias,
    status: item.situacao,
    amount: item.valor,
  },
  changes: item.mudancas,
  description: item.titulo,
  days: item.dias,
  time: item.hora,
  amount: item.valor,
  direction: item.sentido,
  done: item.feita,
});

describe("a prova de pesquisar, mudar e apagar", () => {
  it("não repete frase no mesmo dia", () => {
    const keys = crudCases.map(({ hoje, frase }) => `${hoje}|${frase}`);
    assert.equal(new Set(keys).size, keys.length);
  });

  it("a resposta certa de cada caso tira certa", () => {
    for (const one of crudCases) {
      const expected = expectedItems(one);
      const { verdict, problems } = judgeChat(expected, expected.map(perfectAnswer));
      assert.equal(verdict, "certa", `${one.frase}: ${problems}`);
    }
  });

  it("mudar um campo que não foi pedido tira errada", () => {
    const one = crudCases.find(({ frase }) => frase === "adia o dentista");
    const [answer] = expectedItems(one).map(perfectAnswer);
    const drafted = [{ ...answer, changes: { days: 1 } }];
    assert.equal(judgeChat(expectedItems(one), drafted).verdict, "errada");
  });

  it("o dia do mês dito na frase bate com a data esperada", () => {
    for (const { frase, itens } of crudCases) {
      const spoken = frase.match(/\bdia (\d{1,2})\b/);
      if (spoken === null) continue;
      const [item] = itens;
      assert.equal(dayOfMonthOf(item.mudancas?.days ?? item.dia), Number(spoken[1]), frase);
    }
  });

  it("a prova de criar perde só as quatro frases que agora têm ação", () => {
    assert.equal(crudCases.length > 50, true);
    assert.equal(
      creationCasesForCrud.some(({ frase }) => frase.startsWith("exclui a")),
      false,
    );
  });
});
