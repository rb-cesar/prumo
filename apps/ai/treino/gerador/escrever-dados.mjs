// Grava as frases de treino e de validação como conversas, uma por linha.
// Uso, na raiz do projeto:
//   node apps/ai/treino/gerador/escrever-dados.mjs D:/ia/prumo-treino/dados [quantidade]
// A quantidade é a de frases de treino (padrão 8000); a validação tem mais 300.
// Frases de fora do gerador (o painel de treino usa), em arquivos [{ hoje, frase, itens }]:
//   --extras=arquivo.json      entram no treino, além das geradas
//   --reservadas=arquivo.json  são da prova: o gerador não pode copiá-las
// Com --crud, as frases também pesquisam, mudam e apagam (instruções em prova/instrucoes-crud.txt), e o
// padrão é 12000: com 8000, sobrariam poucas frases de criar.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cases as chatCases } from "../prova/prova-chat.mjs";
import { crudCases } from "../prova/prova-crud.mjs";
import { asConversation } from "./conversa.mjs";
import { generateDataset } from "./gerar.mjs";
import { randomCrudExample } from "./mistura-crud.mjs";

const positional = process.argv.slice(2).filter((argument) => !argument.startsWith("--"));
const examplesOf = (name) => {
  const flag = process.argv.find((argument) => argument.startsWith(`--${name}=`));
  return flag ? JSON.parse(readFileSync(flag.slice(name.length + 3), "utf8")) : [];
};
const outputFolder = positional[0];
if (!outputFolder) throw new Error("Diga a pasta de saída, fora do repositório.");

const isCrud = process.argv.includes("--crud");
const TRAINING_PHRASES = Number(positional[1] ?? (isCrud ? 12_000 : 8000));
const VALIDATION_PHRASES = 300;
const SEED = 20261130;

const readHere = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const instructions = readHere(`../prova/instrucoes${isCrud ? "-crud" : ""}.txt`);
const { ajuste, prova, dono } = JSON.parse(readHere("../prova/frases.json"));
// As frases reais do dono (com o gabarito dele) ficam fora do repositório; o gerador não pode copiá-las.
const OWNER_PHRASES_FILE = "D:/ia/prumo-treino/pedidos/gabarito-dono.json";
const ownerPhrases = existsSync(OWNER_PHRASES_FILE)
  ? JSON.parse(readFileSync(OWNER_PHRASES_FILE, "utf8"))
  : [];
const measuredPhrases = [
  ...ajuste,
  ...prova,
  ...dono,
  ...ownerPhrases,
  ...chatCases,
  ...(isCrud ? crudCases : []),
  ...examplesOf("reservadas"),
].map((measured) => measured.frase);

const dataset = generateDataset({
  seed: SEED,
  count: TRAINING_PHRASES + VALIDATION_PHRASES,
  measuredPhrases,
  ...(isCrud ? { makeExample: randomCrudExample } : {}),
});

mkdirSync(outputFolder, { recursive: true });
const files = {
  "treino.jsonl": [...dataset.slice(0, TRAINING_PHRASES), ...examplesOf("extras")],
  "validacao.jsonl": dataset.slice(TRAINING_PHRASES),
};
for (const [file, examples] of Object.entries(files)) {
  writeFileSync(
    join(outputFolder, file),
    `${examples.map((example) => asConversation(instructions, example)).join("\n")}\n`,
  );
  console.log(`${file}: ${examples.length} frases`);
}
