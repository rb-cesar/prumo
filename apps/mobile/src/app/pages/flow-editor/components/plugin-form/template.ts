/* A conversa entre o valor guardado (`TextSource`) e o que o campo de texto desenha. Só funções puras. */

import type { TextPart, TextSource } from "trama-engine/editor";

export function partsOf(value: TextSource | null): TextPart[] {
  if (value === null) return [];
  if (value.from === "field") return [{ field: value.name, kind: "text" }];
  if (value.from === "fixed") return [{ text: String(value.value) }];
  return value.parts;
}

/**
 * Um texto sozinho ou um dado de texto sozinho são guardados no formato de sempre, que o app antigo
 * também entende; só a mistura dos dois vira `template`.
 */
export function sourceOfParts(parts: readonly TextPart[]): TextSource | null {
  const fields = parts.filter((part) => "field" in part);
  const written = parts.map((part) => ("text" in part ? part.text : "")).join("");
  const [only] = fields;
  if (only === undefined) return written === "" ? null : { from: "fixed", value: written };
  if (fields.length === 1 && only.kind === "text" && written.trim() === "") {
    return { from: "field", name: only.field };
  }
  return { from: "template", parts: [...parts] };
}
