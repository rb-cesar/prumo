/* De onde vem o valor de um campo de uma Action: do que chegou do Node anterior, ou escrito nela. */

import { z } from "zod";
import {
  type FlowData,
  type FlowField,
  type FlowFieldKind,
  fits,
  flowFieldKindSchema,
} from "./data.ts";

export const valueSourceSchema = z.discriminatedUnion("from", [
  z.object({ from: z.literal("field"), name: z.string() }),
  z.object({ from: z.literal("fixed"), value: z.union([z.string(), z.number()]) }),
]);
export type ValueSource = z.output<typeof valueSourceSchema>;

/** O valor de verdade; `null` se o campo não foi preenchido ou não veio nada. */
export function resolveValue(source: ValueSource | null, input: FlowData) {
  if (source === null) return null;
  return source.from === "fixed" ? source.value : (input[source.name] ?? null);
}

/** Se a pessoa escolheu escrever e ainda não escreveu. */
export const isBlank = (source: ValueSource | null) =>
  source?.from === "fixed" && String(source.value).trim() === "";

/** O campo que precisa chegar para este valor; nenhum, se ele foi escrito ou não é usado. */
export const fieldNeededBy = (source: ValueSource | null, kind: FlowFieldKind): FlowField[] =>
  source?.from === "field" ? [{ name: source.name, kind }] : [];

/** Um pedaço de um texto montado: o que foi escrito, ou um dado que chega, com o tipo dele. */
const textPartSchema = z.union([
  z.object({ text: z.string() }),
  z.object({ field: z.string(), kind: flowFieldKindSchema }),
]);
export type TextPart = z.output<typeof textPartSchema>;

/**
 * O valor de um campo de texto. Além de um campo só ou de um texto fixo, pode misturar os dois
 * ("Revisar: " + titulo). Os dois primeiros formatos são os mesmos de `ValueSource`.
 */
export const textSourceSchema = z.discriminatedUnion("from", [
  ...valueSourceSchema.options,
  z.object({ from: z.literal("template"), parts: z.array(textPartSchema) }),
]);
export type TextSource = z.output<typeof textSourceSchema>;

/** Como um dado se lê no meio de um texto: a data vira dia/mês/ano e o número usa vírgula. */
function written(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value).replace(".", ",");
  if (typeof value !== "string") return JSON.stringify(value);
  return fits(value, "date") ? value.split("-").reverse().join("/") : value;
}

/** O texto de verdade; `null` se não foi preenchido ou não veio nada que sirva. */
export function resolveText(source: TextSource | null, input: FlowData): string | null {
  if (source === null) return null;
  if (source.from !== "template") {
    const value = resolveValue(source, input);
    return fits(value, "text") ? String(value) : null;
  }
  const text = source.parts
    .map((part) => ("field" in part ? written(input[part.field]) : part.text))
    .join("")
    // Um dado vazio ou tirado do meio não deixa espaço dobrado.
    .replace(/ {2,}/g, " ")
    .trim();
  return text === "" ? null : text;
}

/** Se não há nada escrito nem escolhido. */
export function isEmptyText(source: TextSource | null): boolean {
  if (source === null) return true;
  if (source.from === "field") return source.name === "";
  if (source.from === "fixed") return String(source.value).trim() === "";
  return source.parts.every((part) => "text" in part && part.text.trim() === "");
}

/** Os campos que precisam chegar para este texto. */
export function fieldsNeededByText(source: TextSource | null): FlowField[] {
  if (source?.from !== "template") return fieldNeededBy(source ?? null, "text");
  return source.parts.flatMap((part) =>
    "field" in part ? [{ name: part.field, kind: part.kind }] : [],
  );
}

/** O número que chega sozinho num campo de texto continua número; o resto vira texto. */
export function resolveCell(source: TextSource | null, input: FlowData): string | number {
  const [only, ...rest] = source?.from === "template" ? source.parts : [];
  if (only !== undefined && rest.length === 0 && "field" in only && only.kind === "number") {
    const value = input[only.field];
    if (typeof value === "number") return value;
  }
  return resolveText(source, input) ?? "";
}
