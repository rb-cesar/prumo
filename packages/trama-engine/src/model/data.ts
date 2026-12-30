import { z } from "zod";

/** O que passa de um bloco para o outro: sempre um objeto que dá para escrever em JSON. */
export const flowDataSchema = z.record(z.string(), z.json());
export type FlowData = z.output<typeof flowDataSchema>;

export const flowFieldKindSchema = z.enum(["text", "number", "date", "time", "list"]);
export type FlowFieldKind = z.output<typeof flowFieldKindSchema>;

/** Um dado que um bloco espera receber. */
export type FlowField = { name: string; kind: FlowFieldKind };

/** O nome de um campo vira argumento do código: letras, números e `_`, sem começar por número. */
export const FIELD_NAME = /^[\p{L}_$][\p{L}\p{N}_$]*$/u;

/** Os nomes que os blocos usam entre si, e que a pessoa vê no script. */
export const FIELDS = {
  title: { name: "titulo", kind: "text" },
  amount: { name: "valor", kind: "number" },
  direction: { name: "tipo", kind: "text" },
  dueDate: { name: "prazo", kind: "date" },
  priority: { name: "prioridade", kind: "text" },
  time: { name: "hora", kind: "text" },
  /** Qual evento da agenda é; é por ele que a Action acha o que mudar. */
  eventId: { name: "evento", kind: "text" },
  milestone: { name: "milestone", kind: "text" },
  /** "aberta" ou "concluída". */
  situation: { name: "situacao", kind: "text" },
} as const satisfies Record<string, FlowField>;

/** A tarefa de exemplo do editor: os mesmos nomes que chegam de verdade. */
export const SAMPLE_TASK: FlowData = {
  titulo: "Comprar tinta",
  valor: 240,
  tipo: "despesa",
  prazo: "2026-12-23",
  hora: "14:00",
  prioridade: "alta",
  milestone: "Reforma do quarto",
  situacao: "aberta",
};

const isCell = (value: unknown) =>
  value === null || ["string", "number", "boolean"].includes(typeof value);

/** Um item de lista: um valor simples, ou uma linha deles, com nome (`{}`) ou em ordem (`[]`). */
function isListItem(item: unknown): boolean {
  if (isCell(item)) return true;
  return typeof item === "object" && item !== null && Object.values(item).every(isCell);
}

export function fits(value: unknown, kind: FlowFieldKind): boolean {
  if (kind === "list") return Array.isArray(value) && value.every(isListItem);
  if (kind === "number") return typeof value === "number" && Number.isFinite(value);
  if (kind === "date") return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (kind === "time") return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Os campos esperados que os dados não trazem, ou trazem com o tipo errado. Um campo vazio (`null`)
 * chega: é a tarefa sem valor ou sem prazo, e quem precisa do valor diz isso na hora de rodar.
 */
export function missingFields(data: FlowData, fields: readonly FlowField[]): FlowField[] {
  return fields.filter(({ name, kind }) => data[name] !== null && !fits(data[name], kind));
}

/** O texto de um campo; `null` se ele não veio ou está em branco. */
export function textOf(data: FlowData, field: FlowField): string | null {
  const value = data[field.name];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/** O tipo de um valor de exemplo; o que não dá para saber vale como texto. */
export function kindOf(value: unknown): FlowFieldKind {
  if (typeof value === "number") return "number";
  if (Array.isArray(value)) return "list";
  if (fits(value, "date")) return "date";
  return fits(value, "time") ? "time" : "text";
}

/** Para comparar textos sem olhar maiúsculas, acentos nem espaços nas pontas. */
export const plainText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
