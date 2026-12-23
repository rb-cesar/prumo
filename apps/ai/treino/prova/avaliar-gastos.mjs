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
import { judge, mostSimilar } from "./pontuar.mjs";

const [arrangement, ...flags] = process.argv.slice(2);
const option = (name, fallback) =>
  flags.find((flag) => flag.startsWith(`--${name}=`))?.split("=")[1] ?? fallback;
const model = option("modelo", "qwen3.5:0.8b");
const phraseSet = option("conjunto", "prova");
const showDetails = flags.includes("--detalhes");
const llamaServerUrl = option("servidor", null);
const runLabel = option("rotulo", null);
const sampleSize = Number(option("amostra", 0));
const hasShortRequest = flags.includes("--curto");
const reusesPromptCache = !flags.includes("--sem-cache");
const locksFormat = !flags.includes("--sem-trava");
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

const ENVELOPES = [
  "Moradia",
  "Mercado",
  "Transporte",
  "Lazer",
  "Saúde",
  "Assinaturas",
  "Restaurantes",
];
/** Quantos exemplos vão em cada pedido: o mesmo número nos dois arranjos com modelo. */
const EXAMPLES_PER_REQUEST = fixos.length;
const TODAY = "2026-11-27";

// O contrato e o motor de regras são os do app, carregados do código-fonte.
const loadFromApp = async (path) => (await runnerImport(path)).module;
const { parsePlanDraft } = await loadFromApp("/apps/api/src/schemas/plan-draft.schema.ts");
const { RulesPlanDrafter } = await loadFromApp(
  "/apps/api/src/infra/chat-engines/rules-plan-drafter.ts",
);

const nullable = (schema) => ({ anyOf: [schema, { type: "null" }] });
// O formato é travado: o modelo só consegue responder neste desenho.
const answerSchema = {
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

function messagesFor(phrase) {
  const retrieved = () => mostSimilar(phrase, banco, EXAMPLES_PER_REQUEST);
  const examples = hasShortRequest ? [] : arrangement === "exemplos" ? retrieved() : fixos;
  return [
    { role: "system", content: instructions },
    ...examples.flatMap((example) => [
      { role: "user", content: example.frase },
      { role: "assistant", content: exampleAnswer(example) },
    ]),
    { role: "user", content: phrase },
  ];
}

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json();
  if (body.error) throw new Error(JSON.stringify(body.error));
  return body;
}

async function askOllama(phrase) {
  const body = await postJson(`${ollamaUrl}/api/chat`, {
    model,
    stream: false,
    think: false,
    format: answerSchema,
    options: { temperature: 0, num_ctx: 4096, num_predict: 600 },
    messages: messagesFor(phrase),
  });
  return { text: body.message.content, promptTokens: body.prompt_eval_count ?? 0 };
}

async function askLlamaServer(phrase) {
  const body = await postJson(`${llamaServerUrl}/v1/chat/completions`, {
    messages: messagesFor(phrase),
    temperature: 0,
    max_tokens: 600,
    cache_prompt: reusesPromptCache,
    chat_template_kwargs: { enable_thinking: false },
    ...(locksFormat && {
      response_format: { type: "json_schema", json_schema: { schema: answerSchema, strict: true } },
    }),
  });
  return {
    text: body.choices[0].message.content,
    promptTokens: body.usage?.prompt_tokens ?? 0,
    timings: body.timings,
  };
}

const recordedAnswers = answersFile ? JSON.parse(readFileSync(answersFile, "utf8")) : null;

async function askRecordedAnswers(phrase) {
  return { text: recordedAnswers[phrase] ?? "", promptTokens: 0 };
}

const liveModel = llamaServerUrl ? askLlamaServer : askOllama;
const askModel = recordedAnswers ? askRecordedAnswers : liveModel;
const runsOnOllama = !llamaServerUrl && !recordedAnswers;

if (requestsFile) {
  const requests = phrases.map(({ frase }) => ({ frase, mensagens: messagesFor(frase) }));
  writeFileSync(requestsFile, JSON.stringify(requests));
  console.log(`${requests.length} pedidos gravados em ${requestsFile}`);
  process.exit(0);
}

/** A resposta do modelo, em reais, no formato do contrato do app, em centavos. */
function toContract(modelText) {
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

const rulesDrafter = new RulesPlanDrafter();
let totalMs = 0;
let largestPromptTokens = 0;
const serverTimings = [];
const usesModel = arrangement !== "regras";
if (usesModel) await askModel("oi"); // carrega o modelo antes de medir o tempo

const results = [];
for (const { grupo, frase, gastos } of phrases) {
  const startedAt = performance.now();
  let response;
  if (usesModel) {
    const answer = await askModel(frase);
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

const countBy = (values) =>
  values.reduce((counts, value) => {
    counts[value] = (counts[value] ?? 0) + 1;
    return counts;
  }, {});

const median = (values) => {
  const sorted = [...values].sort((first, second) => first - second);
  return sorted[Math.floor(sorted.length / 2)];
};
const rounded = (value) => Number(value.toFixed(2));

function summarizeTimings() {
  const of = (read) => serverTimings.map(read);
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

const groups = [...new Set(results.map((result) => result.grupo))];
const summary = {
  arranjo: arrangement,
  modelo: usesModel ? model : null,
  conjunto: phraseSet,
  frases: results.length,
  vereditos: { certa: 0, incompleta: 0, errada: 0, ...countBy(results.map((r) => r.verdict)) },
  problemas: countBy(results.flatMap((result) => result.problems)),
  certasPorGrupo: Object.fromEntries(
    groups.map((group) => {
      const inGroup = results.filter((result) => result.grupo === group);
      const right = inGroup.filter((result) => result.verdict === "certa").length;
      return [group, `${right}/${inGroup.length}`];
    }),
  ),
  segundosPorFraseNoPc: usesModel && runsOnOllama ? rounded(totalMs / results.length / 1000) : null,
  ...(recordedAnswers && { formatoTravado: false }),
  maiorPedidoEmTokens: largestPromptTokens || null,
  ...(serverTimings.length > 0 && {
    pedido: hasShortRequest ? "curto" : "com exemplos",
    reaproveitaLeitura: reusesPromptCache,
    formatoTravado: locksFormat,
    tempos: summarizeTimings(),
  }),
};

console.log(JSON.stringify(summary, null, 2));
const failures = results.filter((result) => result.verdict !== "certa");
if (showDetails) for (const failure of failures) console.log(JSON.stringify(failure));
const suffix = usesModel ? `-${runLabel ?? model.replaceAll(/[:/]/g, "-")}` : "";
writeFileSync(
  new URL(`resultado-${phraseSet}-${arrangement}${suffix}.json`, RECORDS),
  `${JSON.stringify({ ...summary, falhas: failures }, null, 2)}\n`,
);
