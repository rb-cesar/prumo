// Experimento: um modelo pequeno transforma uma frase no plano do Prumo?
// Uso: node avaliar.mjs <modelo-do-ollama> [ajuste|prova] [--detalhes]
import { readFileSync, writeFileSync } from "node:fs";
import { planSchema, wrongFields } from "./plano.mjs";
import { applyRules, splitWithoutModel } from "./regras.mjs";

const [model, set = "prova", ...flags] = process.argv.slice(2);
const showDetails = flags.includes("--detalhes");
/** "--regras": o código corrige o modelo. Modelo "sem-ia": só as regras. */
const withRules = flags.includes("--regras");
const withoutModel = model === "sem-ia";
const phrases = JSON.parse(readFileSync(new URL("./frases.json", import.meta.url), "utf8"))[set];
const instructions = readFileSync(new URL("./instrucoes.txt", import.meta.url), "utf8");

async function ask(phrase) {
  const response = await fetch("http://127.0.0.1:11434/api/chat", {
    method: "POST",
    body: JSON.stringify({
      model,
      stream: false,
      think: false,
      format: planSchema,
      options: { temperature: 0, num_ctx: 4096, num_predict: 600 },
      messages: [
        { role: "system", content: instructions },
        { role: "user", content: phrase },
      ],
    }),
  });
  const body = await response.json();
  if (body.error) throw new Error(body.error);
  return body;
}

const failures = [];
const fieldErrors = {};
let passed = 0;
let inventedValues = 0;
let totalMs = 0;
let outputTokens = 0;
let evalNs = 0;
let promptTokens = 0;

if (!withoutModel) await ask("oi"); // carrega o modelo antes de medir o tempo

for (const { frase, acoes } of phrases) {
  const startedAt = Date.now();
  const body = withoutModel ? { message: { content: '{"acoes":[]}' } } : await ask(frase);
  totalMs += Date.now() - startedAt;
  outputTokens += body.eval_count ?? 0;
  evalNs += body.eval_duration ?? 0;
  promptTokens = Math.max(promptTokens, body.prompt_eval_count ?? 0);
  let got = [];
  try {
    got = JSON.parse(body.message.content).acoes ?? [];
  } catch {
    fieldErrors["json-invalido"] = (fieldErrors["json-invalido"] ?? 0) + 1;
  }
  if (withoutModel) got = splitWithoutModel(frase).map((piece) => applyRules(undefined, piece));
  else if (withRules) {
    // Com uma ação só, o código lê a frase inteira (o modelo às vezes corta o trecho).
    got = got.map((guess) => applyRules(guess, got.length === 1 ? frase : guess.trecho));
  }
  const wrong = acoes.flatMap((expected, index) => wrongFields(expected, got[index]));
  if (got.length > acoes.length) wrong.push("acao-sobrando");
  inventedValues += acoes.filter((a, i) => a.valor === null && got[i]?.valor != null).length;
  for (const field of wrong) fieldErrors[field] = (fieldErrors[field] ?? 0) + 1;
  if (wrong.length === 0) passed += 1;
  else failures.push({ frase, erros: [...new Set(wrong)], resposta: got });
}

const summary = {
  modelo: withRules ? `${model} + regras` : model,
  conjunto: set,
  frasesCertas: `${passed}/${phrases.length}`,
  errosPorCampo: fieldErrors,
  valoresInventados: inventedValues,
  segundosPorFrase: Number((totalMs / phrases.length / 1000).toFixed(2)),
  tokensDeSaidaPorSegundo: evalNs ? Math.round(outputTokens / (evalNs / 1e9)) : null,
  tokensDeSaidaPorFrase: Math.round(outputTokens / phrases.length),
  tokensDeEntrada: promptTokens,
};
console.log(JSON.stringify(summary, null, 2));
if (showDetails) for (const failure of failures) console.log(JSON.stringify(failure));
const safeName = `${model}${withRules ? "-regras" : ""}`.replaceAll(/[:/]/g, "-");
writeFileSync(
  new URL(
    `resultado-${set}-${safeName}.json`,
    new URL("../../../../doc/experiments/ia-local/", import.meta.url),
  ),
  JSON.stringify({ ...summary, falhas: failures }, null, 2),
);
