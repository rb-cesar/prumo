// Prova do chat que cria gastos e tarefas, com a data de hoje no pedido e a nota por campo.
// Uso, na raiz do projeto:
//   node apps/ai/treino/prova/avaliar-chat.mjs [--conjunto=prova|crud|dono|gastos] [--crud] [--detalhes]
//        [--rotulo=nome] [--dono=D:/ia/prumo-treino/pedidos/gabarito-dono.json] [--saida=nota.json]
//
// Conjuntos:
//   prova   os casos escritos à mão em prova-chat.mjs
//   dono    as frases reais do dono, com o gabarito dele (arquivo fora do repositório)
//   crud    pesquisar, mudar, apagar e criar milestone, em prova-crud.mjs (já liga --crud)
//   gastos  as 65 frases de gasto de frases.json, conferidas só nos cartões de gasto (não regredir)
//
// --crud é para o modelo que também pesquisa, muda e apaga: instruções e trava próprias.
//
// Como o modelo responde (um dos três):
//   --servidor=http://127.0.0.1:18080   llama-server já no ar (formato travado, como no app; --sem-trava solta)
//   --exportar=pedidos.json             só grava os pedidos, para modelo/responder.py
//   --respostas=respostas.json          julga as respostas gravadas por modelo/responder.py
import { readFileSync, writeFileSync } from "node:fs";
import { runnerImport } from "vite";
import { ENVELOPES } from "./envelopes.mjs";
import { crudSchema } from "./formato-crud.mjs";
import { llamaServer, recordedAnswers } from "./modelos.mjs";
import {
  casesFromExpensePhrases,
  judgeCase,
  keyOf,
  messagesFor,
  summarizeChat,
} from "./nota-chat.mjs";
import { readOptions } from "./opcoes.mjs";
import { cases } from "./prova-chat.mjs";
import { creationCasesForCrud, crudCases } from "./prova-crud.mjs";

const { option, has } = readOptions(process.argv.slice(2));
const phraseSet = option("conjunto", "prova");
const label = option("rotulo", "sem-rotulo");
const serverUrl = option("servidor", null);
const requestsFile = option("exportar", null);
const answersFile = option("respostas", null);
const ownerFile = option("dono", "D:/ia/prumo-treino/pedidos/gabarito-dono.json");
const outputFile = option("saida", null);
const showDetails = has("detalhes");
const locksFormat = !has("sem-trava");

/** Onde ficam os resultados guardados. */
const RECORDS = new URL("../../../../doc/experiments/ia-local/gastos/", import.meta.url);
const readHere = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const isCrud = has("crud") || phraseSet === "crud";
const instructions = readHere(`./instrucoes${isCrud ? "-crud" : ""}.txt`);

const CASE_SETS = {
  prova: () => (isCrud ? creationCasesForCrud : cases),
  crud: () => crudCases,
  dono: () => readJson(ownerFile),
  gastos: () => casesFromExpensePhrases(JSON.parse(readHere("./frases.json")).prova),
};
if (!Object.hasOwn(CASE_SETS, phraseSet)) throw new Error("Conjunto: prova, crud, dono ou gastos.");
const chosen = CASE_SETS[phraseSet]();

if (requestsFile) {
  const requests = chosen.map((one) => ({
    frase: keyOf(one),
    mensagens: messagesFor(instructions, one),
  }));
  writeFileSync(requestsFile, JSON.stringify(requests));
  console.log(`${requests.length} pedidos gravados em ${requestsFile}`);
  process.exit(0);
}

if (!answersFile && !serverUrl) throw new Error("Diga --servidor, --exportar ou --respostas.");
const { AnswerFormat } = (await runnerImport("/apps/api/src/infra/chat-engines/answer-format.ts"))
  .module;
const creationSchema = new AnswerFormat(ENVELOPES).toSchema();
const schema = isCrud ? crudSchema(creationSchema) : creationSchema;
const ask = answersFile
  ? recordedAnswers(readJson(answersFile))
  : llamaServer({ url: serverUrl, schema: locksFormat ? schema : null });

const results = [];
for (const one of chosen) {
  const { text } = await ask(keyOf(one), messagesFor(instructions, one));
  results.push(judgeCase(phraseSet, one, text));
}

const summary = summarizeChat({
  phraseSet,
  label,
  locksFormat: serverUrl ? locksFormat : false,
  results,
});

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
