/*
 * O que a pessoa escreve num campo e o que o motor guarda. "{titulo}" sozinho é o dado que chega;
 * misturado com texto vira um texto montado; o resto é fixo.
 */

import type { FlowData, FlowFieldKind } from "./data.ts";
import { resolveText, type TextPart, type TextSource, type ValueSource } from "./value-source.ts";

export type FieldKinds = Readonly<Record<string, FlowFieldKind>>;

const ONLY_FIELD = /^\{([A-Za-z_][A-Za-z0-9_]*)\}$/;
const ANY_FIELD = /\{([A-Za-z_][A-Za-z0-9_]*)\}/g;
const BRAZILIAN_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

export function parseText(written: string, kinds: FieldKinds = {}): TextSource | null {
  if (written === "") return null;
  const only = ONLY_FIELD.exec(written);
  if (only) return { from: "field", name: only[1] as string };
  const pieces = written.split(ANY_FIELD);
  if (pieces.length === 1) return { from: "fixed", value: written };
  const parts = pieces.flatMap((piece, index): TextPart[] => {
    if (index % 2 === 1) return [{ field: piece, kind: kinds[piece] ?? ("text" as const) }];
    return piece === "" ? [] : [{ text: piece }];
  });
  return { from: "template", parts };
}

function fixedValue(written: string, kind: FlowFieldKind): string | number {
  const trimmed = written.trim();
  if (kind === "number") {
    const amount = Number(trimmed.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(amount) && trimmed !== "" ? amount : written;
  }
  if (kind === "time" && /^\d:\d{2}$/.test(trimmed)) return `0${trimmed}`;
  const date = kind === "date" ? BRAZILIAN_DATE.exec(trimmed) : null;
  if (!date) return trimmed;
  const [, day = "", month = "", year = ""] = date;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** Para data, hora e número: um dado que chega ou um valor fixo, sem mistura. */
export function parseValue(written: string, kind: FlowFieldKind): ValueSource | null {
  if (written === "") return null;
  const only = ONLY_FIELD.exec(written);
  if (only) return { from: "field", name: only[1] as string };
  return { from: "fixed", value: fixedValue(written, kind) };
}

function writtenFixed(value: string | number): string {
  if (typeof value === "number") return String(value).replace(".", ",");
  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return isDate ? value.split("-").reverse().join("/") : value;
}

export function writtenOf(source: TextSource | null | undefined): string {
  if (!source) return "";
  if (source.from === "field") return `{${source.name}}`;
  if (source.from === "fixed") return writtenFixed(source.value);
  return source.parts.map((part) => ("field" in part ? `{${part.field}}` : part.text)).join("");
}

/** Como o campo fica com os dados de exemplo; `null` quando não há nada a mostrar. */
export function previewOf(written: string, data: FlowData): string | null {
  if (!written.includes("{")) return null;
  return resolveText(parseText(written), data);
}
