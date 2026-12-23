// Prova do chat que cria gastos e tarefas, com a data de hoje no pedido e a nota por campo.
// Uso, na raiz do projeto:
//   node apps/ai/treino/prova/avaliar-chat.mjs [--conjunto=prova|dono|gastos] [--detalhes]
//        [--rotulo=nome] [--dono=D:/ia/prumo-treino/pedidos/gabarito-dono.json] [--saida=nota.json]
//
// Conjuntos:
//   prova   os casos escritos à mão em prova-chat.mjs
//   dono    as frases reais do dono, com o gabarito dele (arquivo fora do repositório)
//   gastos  as 65 frases de gasto de frases.json, conferidas só nos cartões de gasto (não regredir)
//
// Como o modelo responde (um dos três):
//   --servidor=http://127.0.0.1:18080   llama-server já no ar (formato travado, como no app; --sem-trava solta)
//   --exportar=pedidos.json             só grava os pedidos, para modelo/responder.py
//   --respostas=respostas.json          julga as respostas gravadas por modelo/responder.py
import { readFileSync, writeFileSync } from "node:fs";
import { runnerImport } from "vite";
import { userMessage } from "../gerador/calendario.mjs";
import { judge } from "./pontuar.mjs";
import { expectedItems, judgeChat, tallyFields } from "./pontuar-chat.mjs";
import { cases } from "./prova-chat.mjs";

const flags = process.argv.slice(2);
const option = (name, fallback) =>
  flags.find((flag) => flag.startsWith(`--${name}=`))?.split("=")[1] ?? fallback;
const phraseSet = option("conjunto", "prova");
const label = option("rotulo", "sem-rotulo");
const serverUrl = option("servidor", null);
const requestsFile = option("exportar", null);
const answersFile = option("respostas", null);
const ownerFile = option("dono", "D:/ia/prumo-treino/pedidos/gabarito-dono.json");
const outputFile = option("saida", null);
const showDetails = flags.includes("--detalhes");
const locksFormat = !flags.includes("--sem-trava");

/** Onde ficam os resultados guardados. */
const RECORDS = new URL("../../../../doc/experiments/ia-local/gastos/", import.meta.url);
const readHere = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const instructions = readHere("./instrucoes.txt");
const ENVELOPES = [
  "Moradia",
  "Mercado",
  "Transporte",
  "Lazer",
  "Saúde",
  "Assinaturas",
  "Restaurantes",
];
const OLD_TODAY = "2026-11-27";

function loadCases() {
  if (phraseSet === "prova") return cases;
  if (phraseSet === "dono") return JSON.parse(readFileSync(ownerFile, "utf8"));
  if (phraseSet === "gastos") {
    return JSON.parse(readHere("./frases.json")).prova.map(({ grupo, frase, gastos }) => ({
      grupo,
      hoje: OLD_TODAY,
      frase,
      gastos,
      itens: [],
    }));
  }
  throw new Error("Conjunto: prova, dono ou gastos.");
}

const chosen = loadCases();
const keyOf = ({ hoje, frase }) => `${hoje}|${frase}`;
const messagesFor = ({ hoje, frase }) => [
  { role: "system", content: instructions },
  { role: "user", content: userMessage(hoje, frase) },
];

if (requestsFile) {
  const requests = chosen.map((one) => ({ frase: keyOf(one), mensagens: messagesFor(one) }));
  writeFileSync(requestsFile, JSON.stringify(requests));
  console.log(`${requests.length} pedidos gravados em ${requestsFile}`);
  process.exit(0);
}

async function askServer(one, schema) {
  const response = await fetch(`${serverUrl}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: messagesFor(one),
      temperature: 0,
      max_tokens: 600,
      chat_template_kwargs: { enable_thinking: false },
      ...(locksFormat && {
        response_format: { type: "json_schema", json_schema: { schema, strict: true } },
      }),
    }),
  });
  const body = await response.json();
  if (body.error) throw new Error(JSON.stringify(body.error));
  return body.choices[0].message.content;
}

const recorded = answersFile ? JSON.parse(readFileSync(answersFile, "utf8")) : null;
if (!recorded && !serverUrl) throw new Error("Diga --servidor, --exportar ou --respostas.");
const { AnswerFormat } = (await runnerImport("/apps/api/src/infra/chat-engines/answer-format.ts"))
  .module;
const schema = new AnswerFormat(ENVELOPES).toSchema();

/** Os itens que o modelo escreveu, ou null se a resposta não dá para ler. */
function readItems(text) {
  try {
    const { items } = JSON.parse(text);
    return Array.isArray(items) ? items : null;
  } catch {
    return null;
  }
}

const results = [];
for (const one of chosen) {
  const text = recorded ? (recorded[keyOf(one)] ?? "") : await askServer(one, schema);
  const items = readItems(text);
  let judgement;
  if (phraseSet === "gastos") {
    const cards = (items ?? [])
      .filter((item) => item.action === "createExpense")
      .map((item) => ({
        amountInCents:
          typeof item.amount === "number" && item.amount > 0 ? Math.round(item.amount * 100) : null,
        envelopeName: item.envelopeName ?? null,
      }));
    judgement =
      items === null
        ? { verdict: "errada", problems: ["resposta inválida"], fields: [] }
        : { ...judge(one.gastos, cards), fields: [] };
  } else {
    judgement = judgeChat(expectedItems(one), items);
  }
  results.push({
    grupo: one.grupo,
    hoje: one.hoje,
    frase: one.frase,
    ...judgement,
    resposta: items,
  });
}

const countBy = (values) =>
  values.reduce((counts, value) => {
    counts[value] = (counts[value] ?? 0) + 1;
    return counts;
  }, {});

const groups = [...new Set(results.map((result) => result.grupo))];
const summary = {
  conjunto: phraseSet,
  rotulo: label,
  frases: results.length,
  formatoTravado: serverUrl ? locksFormat : false,
  vereditos: { certa: 0, incompleta: 0, errada: 0, ...countBy(results.map((r) => r.verdict)) },
  problemas: countBy(results.flatMap((result) => result.problems)),
  certasPorGrupo: Object.fromEntries(
    groups.map((group) => {
      const inGroup = results.filter((result) => result.grupo === group);
      return [group, `${inGroup.filter((r) => r.verdict === "certa").length}/${inGroup.length}`];
    }),
  ),
  ...(phraseSet !== "gastos" && { acertosPorCampo: tallyFields(results) }),
};

console.log(JSON.stringify(summary, null, 2));
const failures = results.filter((result) => result.verdict !== "certa");
if (showDetails) {
  for (const { grupo, hoje, frase, problems, resposta } of failures) {
    console.log(JSON.stringify({ grupo, hoje, frase, problems, resposta }));
  }
}
// O conjunto do dono guarda frases reais: o resultado dele fica fora do repositório.
const defaultOutputUrl =
  phraseSet === "dono"
    ? new URL(`file:///D:/ia/prumo-treino/medicao/resultado-chat-dono-${label}.json`)
    : new URL(`resultado-chat-${phraseSet}-${label}.json`, RECORDS);
const savedFailures = failures.map(({ fields, ...rest }) => rest);
writeFileSync(
  outputFile ?? defaultOutputUrl,
  `${JSON.stringify({ ...summary, falhas: savedFailures }, null, 2)}\n`,
);
