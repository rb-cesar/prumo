import { z } from "zod";

/** O que passa de um bloco para o outro: sempre um objeto que dá para escrever em JSON. */
export const flowDataSchema = z.record(z.string(), z.json());
export type FlowData = z.output<typeof flowDataSchema>;

export type FlowFieldKind = "text" | "number" | "date";

/** Um dado que um bloco espera receber. */
export type FlowField = { name: string; kind: FlowFieldKind };

/** Os nomes que os blocos usam entre si, e que a pessoa vê no script. */
export const FIELDS = {
  title: { name: "titulo", kind: "text" },
  amount: { name: "valor", kind: "number" },
  direction: { name: "tipo", kind: "text" },
  dueDate: { name: "prazo", kind: "date" },
  priority: { name: "prioridade", kind: "text" },
} as const satisfies Record<string, FlowField>;

/** A tarefa de exemplo do editor: os mesmos nomes que chegam de verdade. */
export const SAMPLE_TASK: FlowData = {
  titulo: "Comprar tinta",
  valor: 240,
  tipo: "despesa",
  prazo: "2026-12-23",
  prioridade: "alta",
  milestone: "Reforma do quarto",
};

function fits(value: unknown, kind: FlowFieldKind): boolean {
  if (kind === "number") return typeof value === "number" && Number.isFinite(value);
  if (kind === "date") return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  return typeof value === "string" && value.trim() !== "";
}

/** Os campos esperados que os dados não trazem, ou trazem com o tipo errado. */
export function missingFields(data: FlowData, fields: readonly FlowField[]): FlowField[] {
  return fields.filter((field) => !fits(data[field.name], field.kind));
}

/** O texto de um campo; `null` se ele não veio ou está em branco. */
export function textOf(data: FlowData, field: FlowField): string | null {
  const value = data[field.name];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}
