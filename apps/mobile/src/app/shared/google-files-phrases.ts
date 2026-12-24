/* As frases dos Nodes das Planilhas e do Drive. */

import type { FlowSettingsOf, TextSource } from "trama-engine/editor";
import { chosen, type Part, text } from "./flow-phrase-parts";

/** Um texto montado, com os dados pelo nome; `undefined` enquanto está vazio. */
export function namedText(source: TextSource | null): string | undefined {
  if (source === null) return undefined;
  if (source.from === "field") return source.name;
  if (source.from === "fixed") return String(source.value) || undefined;
  return source.parts.map((part) => ("field" in part ? part.field : part.text)).join("");
}

export function sheetsActionPhrase({
  operation,
  name,
  spreadsheet,
  list,
}: FlowSettingsOf<"sheets-action">): Array<Part<FlowSettingsOf<"sheets-action">>> {
  if (operation === null) return [chosen("operation", undefined)];
  if (operation === "create") return [text("Criar a planilha "), chosen("name", namedText(name))];
  if (operation === "add-rows") {
    return [
      text("Pôr a lista "),
      chosen("list", list ?? undefined),
      text(" na planilha "),
      chosen("spreadsheet", spreadsheet?.name),
    ];
  }
  return [text("Pôr uma linha na planilha "), chosen("spreadsheet", spreadsheet?.name)];
}

export function driveActionPhrase({
  name,
}: FlowSettingsOf<"drive-action">): Array<Part<FlowSettingsOf<"drive-action">>> {
  return [text("Criar no Drive o arquivo "), chosen("name", namedText(name))];
}

export function sheetsTriggerPhrase({
  spreadsheet,
  time,
}: FlowSettingsOf<"sheets-trigger">): Array<Part<FlowSettingsOf<"sheets-trigger">>> {
  return [
    text("Todo dia, às "),
    chosen("time", time.replace(/^0/, "")),
    text(", trazer as linhas da planilha "),
    chosen("spreadsheet", spreadsheet?.name),
  ];
}
