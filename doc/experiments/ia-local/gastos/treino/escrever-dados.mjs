// Grava as frases de treino e de validação como conversas, uma por linha.
// Uso, na raiz do projeto:
//   node doc/experiments/ia-local/gastos/treino/escrever-dados.mjs D:/ia/prumo-treino/dados [quantidade]
// A quantidade é a de frases de treino (padrão 8000); a validação tem mais 300.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { userMessage } from "./calendario.mjs";
import { generateDataset } from "./gerar.mjs";

const outputFolder = process.argv[2];
if (!outputFolder) throw new Error("Diga a pasta de saída, fora do repositório.");

const TRAINING_PHRASES = Number(process.argv[3] ?? 8000);
const VALIDATION_PHRASES = 300;
const SEED = 20261130;

const readHere = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const instructions = readHere("../instrucoes.txt");
const { ajuste, prova, dono } = JSON.parse(readHere("../frases.json"));
const measuredPhrases = [...ajuste, ...prova, ...dono].map((measured) => measured.frase);

const dataset = generateDataset({
  seed: SEED,
  count: TRAINING_PHRASES + VALIDATION_PHRASES,
  measuredPhrases,
});

const asConversation = ({ hoje, frase, itens }) =>
  JSON.stringify({
    mensagens: [
      { role: "system", content: instructions },
      { role: "user", content: userMessage(hoje, frase) },
      { role: "assistant", content: JSON.stringify({ items: itens }) },
    ],
  });

mkdirSync(outputFolder, { recursive: true });
const files = {
  "treino.jsonl": dataset.slice(0, TRAINING_PHRASES),
  "validacao.jsonl": dataset.slice(TRAINING_PHRASES),
};
for (const [file, examples] of Object.entries(files)) {
  writeFileSync(join(outputFolder, file), `${examples.map(asConversation).join("\n")}\n`);
  console.log(`${file}: ${examples.length} frases`);
}
