// Gera o arquivo do modelo que o plugin do celular abre, com os pesos separados (ver separar.mjs).
// Uso: node escrever-modelo-celular.mjs <entrada.gguf> <saida.gguf>
import { readFileSync, writeFileSync } from "node:fs";
import { readGguf, writeGguf } from "./gguf.mjs";
import { splitMergedTensors } from "./separar.mjs";

const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath || !outputPath || inputPath === outputPath) {
  throw new Error("Diga o arquivo de entrada e um arquivo de saída diferente.");
}

const model = readGguf(readFileSync(inputPath));
const split = splitMergedTensors(model.tensors, model.wantedNumbers);
writeFileSync(outputPath, writeGguf({ ...model, tensors: split }));

console.log(`${model.tensors.length} tensores lidos, ${split.length} gravados em ${outputPath}`);
