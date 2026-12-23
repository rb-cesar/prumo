// Compara o que o modelo respondeu com o que deveria sair, campo a campo. Regra pura: sem arquivo nem rede.
import { daysBetween } from "../gerador/calendario.mjs";

const ACTION_OF = {
  gasto: "createExpense",
  tarefa: "createTask",
  fora: "unsupported",
  pesquisa: "find",
  muda: "update",
  apaga: "delete",
  milestone: "createMilestone",
};

/** O alvo de um caso, como a resposta o escreve. */
const expectedTarget = (hoje, { tipo = null, nome = "", dia, situacao = null, valor = null }) => ({
  tipo,
  nome,
  dias: dia === undefined ? null : daysBetween(hoje, dia),
  situacao,
  valor,
});

/** Nas mudanças, o dia do caso é uma data; `null` é tirar. */
const expectedChanges = (hoje, mudancas) => ({
  ...mudancas,
  ...(typeof mudancas.days === "string" && { days: daysBetween(hoje, mudancas.days) }),
});

/** Os campos que cada ação confere, na ordem em que aparecem no relatório. */
export const FIELDS = {
  createExpense: ["valor", "envelope"],
  createTask: ["dias", "hora", "valor", "sentido", "feita"],
  unsupported: [],
  find: ["tipo", "nome", "diaDoAlvo", "situacao", "valorDoAlvo"],
  delete: ["tipo", "nome", "diaDoAlvo", "situacao", "valorDoAlvo"],
  update: ["tipo", "nome", "diaDoAlvo", "situacao", "valorDoAlvo", "mudancas"],
  createMilestone: ["titulo", "dias"],
};

/** O esperado de um caso, com o prazo já em dias a partir de `hoje` (o caso guarda a data). */
export function expectedItems({ hoje, itens }) {
  return itens.map((item) => {
    if (item.acao === "tarefa") {
      return {
        action: "createTask",
        dias: item.dia === null ? null : daysBetween(hoje, item.dia),
        hora: item.hora,
        valor: item.valor,
        sentido: item.sentido,
        feita: item.feito,
      };
    }
    if (item.acao === "gasto") {
      return { action: "createExpense", valor: item.valor, envelope: item.envelope };
    }
    const action = ACTION_OF[item.acao];
    if (item.acao === "milestone") {
      const dias = item.dia === null ? null : daysBetween(hoje, item.dia);
      return { action, titulo: item.nome, dias };
    }
    if (item.alvo === undefined) return { action };
    return {
      action,
      ...expectedTarget(hoje, item.alvo),
      ...(item.mudancas && { mudancas: expectedChanges(hoje, item.mudancas) }),
    };
  });
}

const sameAmount = (expected, drafted) =>
  expected === null
    ? drafted === null || drafted === undefined
    : typeof drafted === "number" && Math.abs(expected - drafted) < 0.005;

const orNull = (value) => (value === undefined ? null : value);

/** Nome sem acento, maiúscula nem artigo: "A Faxina" é "faxina". */
const plainName = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/^(os?|as?) /, "");

const sameChange = (field, expected, drafted) => {
  if (expected === null || drafted === null) return expected === drafted;
  if (field === "title" || field === "milestone") return plainName(expected) === plainName(drafted);
  if (field === "amount") return sameAmount(expected, drafted);
  return expected === drafted;
};

/** Certo é mudar exatamente os campos pedidos: nem a mais, nem a menos. */
const sameChanges = (expected, drafted = {}) => {
  const fields = Object.keys(expected);
  return (
    Object.keys(drafted).length === fields.length &&
    fields.every((field) => field in drafted && sameChange(field, expected[field], drafted[field]))
  );
};

const checkers = {
  tipo: (expected, drafted) => expected.tipo === orNull(drafted.target?.type),
  nome: (expected, drafted) => plainName(expected.nome) === plainName(drafted.target?.name),
  diaDoAlvo: (expected, drafted) => expected.dias === orNull(drafted.target?.days),
  situacao: (expected, drafted) => expected.situacao === orNull(drafted.target?.status),
  valorDoAlvo: (expected, drafted) => sameAmount(expected.valor, drafted.target?.amount),
  mudancas: (expected, drafted) => sameChanges(expected.mudancas, drafted.changes),
  titulo: (expected, drafted) => plainName(expected.titulo) === plainName(drafted.description),
  valor: (expected, drafted) => sameAmount(expected.valor, drafted.amount),
  envelope: (expected, drafted) => expected.envelope.includes(orNull(drafted.envelopeName)),
  dias: (expected, drafted) => expected.dias === orNull(drafted.days),
  hora: (expected, drafted) => expected.hora === orNull(drafted.time),
  sentido: (expected, drafted) => expected.sentido === orNull(drafted.direction),
  feita: (expected, drafted) => expected.feita === (drafted.done === true),
};

/**
 * Para cada caso: "certa" se todos os itens saem como deveriam, "errada" se há item a mais ou a menos, ação
 * trocada ou algum campo errado. `campos` diz, de cada campo conferido, se acertou: o relatório soma por campo.
 */
export function judgeChat(expected, draftedItems) {
  if (draftedItems === null) {
    return { verdict: "errada", problems: ["resposta inválida"], fields: [] };
  }
  if (draftedItems.length > expected.length) {
    return { verdict: "errada", problems: ["item a mais"], fields: [] };
  }
  if (draftedItems.length < expected.length) {
    return { verdict: "errada", problems: ["item faltando"], fields: [] };
  }

  const problems = [];
  const fields = [];
  expected.forEach((wanted, position) => {
    const drafted = draftedItems[position];
    if (drafted.action !== wanted.action) {
      problems.push(`ação errada (${wanted.action} → ${drafted.action})`);
      fields.push({ action: wanted.action, field: "ação", right: false });
      return;
    }
    fields.push({ action: wanted.action, field: "ação", right: true });
    for (const field of FIELDS[wanted.action]) {
      const right = checkers[field](wanted, drafted);
      fields.push({ action: wanted.action, field, right });
      if (!right) problems.push(field);
    }
  });
  return {
    verdict: problems.length === 0 ? "certa" : "errada",
    problems: [...new Set(problems)],
    fields,
  };
}

/** De um monte de resultados, quantos acertos em cada campo (por ação). */
export function tallyFields(results) {
  const tally = {};
  for (const { fields } of results) {
    for (const { action, field, right } of fields) {
      const key = `${action}.${field}`;
      tally[key] ??= { right: 0, total: 0 };
      tally[key].total += 1;
      if (right) tally[key].right += 1;
    }
  }
  return Object.fromEntries(
    Object.entries(tally).map(([key, { right, total }]) => [key, `${right}/${total}`]),
  );
}
