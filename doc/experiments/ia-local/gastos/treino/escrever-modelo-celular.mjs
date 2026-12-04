// Gera o arquivo do modelo que o plugin do celular abre, com os pesos separados (ver separar.mjs).
// Uso: node escrever-modelo-celular.mjs <entrada.gguf> <saida.gguf>
import { readFileSync, writeFileSync } from "node:fs";
import { splitMergedTensors } from "./separar.mjs";

const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath || !outputPath || inputPath === outputPath) {
  throw new Error("Diga o arquivo de entrada e um arquivo de saída diferente.");
}

const file = readFileSync(inputPath);
let at = 0;
const u32 = () => {
  at += 4;
  return file.readUInt32LE(at - 4);
};
const u64 = () => {
  at += 8;
  return Number(file.readBigUInt64LE(at - 8));
};
const text = () => {
  const length = u64();
  at += length;
  return file.toString("utf8", at - length, at);
};

const NUMBER_SIZES = { 0: 1, 1: 1, 2: 2, 3: 2, 4: 4, 5: 4, 6: 4, 7: 1, 10: 8, 11: 8, 12: 8 };
const TEXT_TYPE = 8;
const LIST_TYPE = 9;
const skipValue = (type) => {
  if (type === TEXT_TYPE) text();
  else if (type === LIST_TYPE) {
    const itemType = u32();
    const length = u64();
    for (let i = 0; i < length; i++) skipValue(itemType);
  } else if (type in NUMBER_SIZES) at += NUMBER_SIZES[type];
  else throw new Error(`tipo de metadado desconhecido: ${type}`);
};

if (file.toString("ascii", 0, 4) !== "GGUF") throw new Error("A entrada não é um GGUF.");
at = 4;
const version = u32();
const tensorCount = u64();
const keyCount = u64();

const metadataStart = at;
const wantedNumbers = {};
let alignment = 32;
for (let i = 0; i < keyCount; i++) {
  const key = text();
  const type = u32();
  if (key === "qwen35.ssm.inner_size") wantedNumbers.innerSize = file.readUInt32LE(at);
  if (key === "qwen35.ssm.group_count") wantedNumbers.headCount = file.readUInt32LE(at);
  if (key === "general.alignment") alignment = file.readUInt32LE(at);
  skipValue(type);
}
// Os metadados são copiados como estão, byte a byte.
const metadata = file.subarray(metadataStart, at);

const infos = Array.from({ length: tensorCount }, () => ({
  name: text(),
  dimensions: Array.from({ length: u32() }, u64),
  type: u32(),
  offset: u64(),
}));
const aligned = (position) => Math.ceil(position / alignment) * alignment;
const dataStart = aligned(at);

const byPosition = [...infos].sort((a, b) => a.offset - b.offset);
const endOf = new Map(
  byPosition.map((info, i) => [info, byPosition[i + 1]?.offset ?? file.length - dataStart]),
);
// O intervalo até o próximo tensor pode ter sobra de alinhamento, menor que uma linha.
const tensors = infos.map((info) => {
  const slotSize = endOf.get(info) - info.offset;
  const rows = info.dimensions.slice(1).reduce((total, size) => total * size, 1);
  const size = slotSize - (slotSize % rows);
  const start = dataStart + info.offset;
  return { ...info, data: file.subarray(start, start + size) };
});

const split = splitMergedTensors(tensors, wantedNumbers);

const bytes = (size, write) => {
  const buffer = Buffer.alloc(size);
  write(buffer);
  return buffer;
};
const writeU32 = (value) => bytes(4, (buffer) => buffer.writeUInt32LE(value));
const writeU64 = (value) => bytes(8, (buffer) => buffer.writeBigUInt64LE(BigInt(value)));
const writeText = (value) => [writeU64(Buffer.byteLength(value)), Buffer.from(value, "utf8")];

let offset = 0;
const tensorInfos = split.flatMap(({ name, dimensions, type, data }) => {
  const entry = [
    ...writeText(name),
    writeU32(dimensions.length),
    ...dimensions.map(writeU64),
    writeU32(type),
    writeU64(offset),
  ];
  offset = aligned(offset + data.length);
  return entry;
});

const header = Buffer.concat([
  Buffer.from("GGUF", "ascii"),
  writeU32(version),
  writeU64(split.length),
  writeU64(keyCount),
  metadata,
  ...tensorInfos,
]);
const padding = (length) => Buffer.alloc(aligned(length) - length);
const body = split.flatMap(({ data }) => [data, padding(data.length)]);
writeFileSync(outputPath, Buffer.concat([header, padding(header.length), ...body]));

console.log(`${tensors.length} tensores lidos, ${split.length} gravados em ${outputPath}`);
