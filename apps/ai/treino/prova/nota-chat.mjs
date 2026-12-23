// A nota da prova do chat: casos, pedidos, julgamento e resumo. Sem arquivo nem rede.
import { userMessage } from "../gerador/calendario.mjs";
import { judge } from "./pontuar.mjs";
import { expectedItems, judgeChat, tallyFields } from "./pontuar-chat.mjs";
import { problemsOf, rightByGroup, verdictsOf } from "./relatorio.mjs";

const OLD_TODAY = "2026-11-27";

/** As frases de gasto antigas como casos do chat: só os cartões de gasto são conferidos. */
export const casesFromExpensePhrases = (phrases) =>
  phrases.map(({ grupo, frase, gastos }) => ({
    grupo,
    hoje: OLD_TODAY,
    frase,
    gastos,
    itens: [],
  }));

export const keyOf = ({ hoje, frase }) => `${hoje}|${frase}`;

export const messagesFor = (instructions, { hoje, frase }) => [
  { role: "system", content: instructions },
  { role: "user", content: userMessage(hoje, frase) },
];

/** Os itens que o modelo escreveu, ou null se a resposta não dá para ler. */
function readItems(text) {
  try {
    const { items } = JSON.parse(text);
    return Array.isArray(items) ? items : null;
  } catch {
    return null;
  }
}

function judgeExpenseCards(expected, items) {
  if (items === null) return { verdict: "errada", problems: ["resposta inválida"], fields: [] };
  const cards = items
    .filter((item) => item.action === "createExpense")
    .map((item) => ({
      amountInCents:
        typeof item.amount === "number" && item.amount > 0 ? Math.round(item.amount * 100) : null,
      envelopeName: item.envelopeName ?? null,
    }));
  return { ...judge(expected, cards), fields: [] };
}

export function judgeCase(phraseSet, one, text) {
  const items = readItems(text);
  const judgement =
    phraseSet === "gastos"
      ? judgeExpenseCards(one.gastos, items)
      : judgeChat(expectedItems(one), items);
  return { grupo: one.grupo, hoje: one.hoje, frase: one.frase, ...judgement, resposta: items };
}

export const summarizeChat = ({ phraseSet, label, locksFormat, results }) => ({
  conjunto: phraseSet,
  rotulo: label,
  frases: results.length,
  formatoTravado: locksFormat,
  vereditos: verdictsOf(results),
  problemas: problemsOf(results),
  certasPorGrupo: rightByGroup(results),
  ...(phraseSet !== "gastos" && { acertosPorCampo: tallyFields(results) }),
});
