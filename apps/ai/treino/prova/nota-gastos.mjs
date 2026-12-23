// A nota da prova de gastos: formato, pedido, contrato e resumo. Sem arquivo nem rede.
import { ENVELOPES } from "./envelopes.mjs";
import { problemsOf, rightByGroup, verdictsOf } from "./relatorio.mjs";

const nullable = (schema) => ({ anyOf: [schema, { type: "null" }] });
// O formato é travado: o modelo só consegue responder neste desenho.
export const answerSchema = {
  type: "object",
  properties: {
    items: {
      type: "array",
      minItems: 1,
      maxItems: 6,
      items: {
        type: "object",
        properties: {
          sourceText: { type: "string" },
          action: { enum: ["createExpense", "unsupported"] },
          description: { type: "string" },
          amount: nullable({ type: "number" }),
          envelopeName: nullable({ enum: ENVELOPES }),
        },
        required: ["sourceText", "action", "description", "amount", "envelopeName"],
      },
    },
  },
  required: ["items"],
};

function exampleAnswer(example) {
  const items = example.itens.map(([sourceText, description, amount, envelopeName]) =>
    description === "fora"
      ? { sourceText, action: "unsupported", description: "", amount: null, envelopeName: null }
      : { sourceText, action: "createExpense", description, amount, envelopeName },
  );
  return JSON.stringify({ items });
}

/** `examples` vão como conversa antes da frase; sem eles, o pedido é o curto. */
export const messagesFor = (instructions, examples, phrase) => [
  { role: "system", content: instructions },
  ...examples.flatMap((example) => [
    { role: "user", content: example.frase },
    { role: "assistant", content: exampleAnswer(example) },
  ]),
  { role: "user", content: phrase },
];

/** A resposta do modelo, em reais, no formato do contrato do app, em centavos. */
export function toContract(modelText) {
  try {
    const { items } = JSON.parse(modelText);
    return {
      items: items.map(({ amount, ...item }) => ({
        ...item,
        amountInCents: amount !== null && amount > 0 ? Math.round(amount * 100) : null,
      })),
    };
  } catch {
    return null;
  }
}

const median = (values) => {
  const sorted = [...values].sort((first, second) => first - second);
  return sorted[Math.floor(sorted.length / 2)];
};
const rounded = (value) => Number(value.toFixed(2));

export function summarizeTimings(timings) {
  const of = (read) => timings.map(read);
  return {
    segundosPorFraseMediana: rounded(median(of((t) => t.totalMs)) / 1000),
    segundosPorFrasePior: rounded(Math.max(...of((t) => t.totalMs)) / 1000),
    segundosLendoOPedidoMediana: rounded(median(of((t) => t.prompt_ms)) / 1000),
    segundosEscrevendoMediana: rounded(median(of((t) => t.predicted_ms)) / 1000),
    tokensLidosMediana: median(of((t) => t.prompt_n)),
    tokensReaproveitadosMediana: median(of((t) => t.cache_n ?? 0)),
    tokensLidosPorSegundo: Math.round(median(of((t) => t.prompt_per_second))),
    tokensEscritosPorSegundo: Math.round(median(of((t) => t.predicted_per_second))),
  };
}

export const summarizeExpenses = (run) => ({
  arranjo: run.arrangement,
  modelo: run.model,
  conjunto: run.phraseSet,
  frases: run.results.length,
  vereditos: verdictsOf(run.results),
  problemas: problemsOf(run.results),
  certasPorGrupo: rightByGroup(run.results),
  segundosPorFraseNoPc: run.secondsPerPhrase,
  ...(run.recorded && { formatoTravado: false }),
  maiorPedidoEmTokens: run.largestPromptTokens || null,
  ...(run.timings.length > 0 && {
    ...run.serverSetup,
    tempos: summarizeTimings(run.timings),
  }),
});
