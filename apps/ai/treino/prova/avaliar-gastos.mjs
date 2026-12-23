// Prova de frases de gastos: o que cada arranjo mostraria em cartões.
// Uso, na raiz do projeto:
//   node apps/ai/treino/prova/avaliar-gastos.mjs <regras|modelo|exemplos>
//        [--modelo=qwen3.5:0.8b] [--conjunto=prova] [--detalhes]
// OLLAMA_URL muda o endereço do Ollama (padrão http://127.0.0.1:11434).
//
// Com um llama-server (por exemplo, no celular), que também mede o tempo:
//   --servidor=http://127.0.0.1:18080 --rotulo=celular-q8
//   --curto        pedido sem os exemplos
//   --sem-cache    lê o pedido inteiro a cada frase, como na primeira vez
//   --amostra=8    só 8 frases, espalhadas pela prova
//   --sem-trava    não trava o formato da resposta
//
// Com o modelo rodado por fora, em Python, sem formato travado (veja modelo/responder.py):
//   --exportar=pedidos.json     grava os pedidos e para
//   --respostas=respostas.json --rotulo=treinado   julga as respostas gravadas
//   --curto vale nos dois
import { readFileSync, writeFileSync } from "node:fs";
import { runnerImport } from "vite";
import { ENVELOPES } from "./envelopes.mjs";
import { llamaServer, ollama, recordedAnswers } from "./modelos.mjs";
import { answerSchema, messagesFor, summarizeExpenses, toContract } from "./nota-gastos.mjs";
import { readOptions } from "./opcoes.mjs";
import { judge } from "./pontuar.mjs";
import { mostSimilar } from "./semelhanca.mjs";

const [arrangement, ...flags] = process.argv.slice(2);
const { option, has } = readOptions(flags);
const model = option("modelo", "qwen3.5:0.8b");
const phraseSet = option("conjunto", "prova");
const showDetails = has("detalhes");
const llamaServerUrl = option("servidor", null);
const runLabel = option("rotulo", null);
const sampleSize = Number(option("amostra", 0));
const hasShortRequest = has("curto");
const reusesPromptCache = !has("sem-cache");
const locksFormat = !has("sem-trava");
const requestsFile = option("exportar", null);
const answersFile = option("respostas", null);
const ollamaUrl = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";

if (!["regras", "modelo", "exemplos"].includes(arrangement)) {
  throw new Error("Diga o arranjo: regras, modelo ou exemplos.");
}

/** Onde ficam os resultados guardados. */
const RECORDS = new URL("../../../../doc/experiments/ia-local/gastos/", import.meta.url);
const readHere = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const allPhrases = JSON.parse(readHere("./frases.json"))[phraseSet];
const phrases =
  sampleSize > 0
    ? Array.from(
        { length: sampleSize },
        (_, position) => allPhrases[Math.floor((position * allPhrases.length) / sampleSize)],
      )
    : allPhrases;
const { fixos, banco } = JSON.parse(readHere("./exemplos.json"));
const instructions = readHere("./instrucoes.txt");
/** Quantos exemplos vão em cada pedido: o mesmo número nos dois arranjos com modelo. */
const EXAMPLES_PER_REQUEST = fixos.length;
const TODAY = "2026-11-27";

// O contrato e o motor de regras são os do app, carregados do código-fonte.
const loadFromApp = async (path) => (await runnerImport(path)).module;
const { parsePlanDraft } = await loadFromApp("/apps/api/src/schemas/plan-draft.schema.ts");
const { RulesPlanDrafter } = await loadFromApp(
  "/apps/api/src/infra/chat-engines/rules-plan-drafter.ts",
);

function examplesFor(phrase) {
  if (hasShortRequest) return [];
  return arrangement === "exemplos" ? mostSimilar(phrase, banco, EXAMPLES_PER_REQUEST) : fixos;
}
const requestFor = (phrase) => messagesFor(instructions, examplesFor(phrase), phrase);

function chooseModel() {
  if (answersFile) return recordedAnswers(JSON.parse(readFileSync(answersFile, "utf8")));
  if (llamaServerUrl) {
    const schema = locksFormat ? answerSchema : null;
    return llamaServer({ url: llamaServerUrl, schema, cachePrompt: reusesPromptCache });
  }
  return ollama({ url: ollamaUrl, model, schema: answerSchema });
}
const askModel = chooseModel();
const ask = (phrase) => askModel(phrase, requestFor(phrase));
const runsOnOllama = !llamaServerUrl && !answersFile;

if (requestsFile) {
  const requests = phrases.map(({ frase }) => ({ frase, mensagens: requestFor(frase) }));
  writeFileSync(requestsFile, JSON.stringify(requests));
  console.log(`${requests.length} pedidos gravados em ${requestsFile}`);
  process.exit(0);
}

const rulesDrafter = new RulesPlanDrafter();
let totalMs = 0;
let largestPromptTokens = 0;
const serverTimings = [];
const usesModel = arrangement !== "regras";
if (usesModel) await ask("oi"); // carrega o modelo antes de medir o tempo

const results = [];
for (const { grupo, frase, gastos } of phrases) {
  const startedAt = performance.now();
  let response;
  if (usesModel) {
    const answer = await ask(frase);
    largestPromptTokens = Math.max(largestPromptTokens, answer.promptTokens);
    if (answer.timings) {
      serverTimings.push({ ...answer.timings, totalMs: performance.now() - startedAt });
    }
    response = toContract(answer.text);
  } else {
    const answer = await rulesDrafter.draftPlan({
      phrase: frase,
      today: TODAY,
      envelopeNames: ENVELOPES,
    });
    response = answer.response;
  }
  totalMs += performance.now() - startedAt;

  const draft = parsePlanDraft(response);
  const cards = draft?.items.filter((item) => item.action === "createExpense") ?? [];
  const judgement =
    draft === null ? { verdict: "errada", problems: ["resposta inválida"] } : judge(gastos, cards);
  results.push({ grupo, frase, ...judgement, cartoes: cards });
}

const summary = summarizeExpenses({
  arrangement,
  model: usesModel ? model : null,
  phraseSet,
  results,
  secondsPerPhrase:
    usesModel && runsOnOllama ? Number((totalMs / results.length / 1000).toFixed(2)) : null,
  recorded: Boolean(answersFile),
  largestPromptTokens,
  timings: serverTimings,
  serverSetup: {
    pedido: hasShortRequest ? "curto" : "com exemplos",
    reaproveitaLeitura: reusesPromptCache,
    formatoTravado: locksFormat,
  },
});

console.log(JSON.stringify(summary, null, 2));
const failures = results.filter((result) => result.verdict !== "certa");
if (showDetails) for (const failure of failures) console.log(JSON.stringify(failure));
const suffix = usesModel ? `-${runLabel ?? model.replaceAll(/[:/]/g, "-")}` : "";
writeFileSync(
  new URL(`resultado-${phraseSet}-${arrangement}${suffix}.json`, RECORDS),
  `${JSON.stringify({ ...summary, falhas: failures }, null, 2)}\n`,
);
