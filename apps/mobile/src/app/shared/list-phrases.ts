/* As frases do Filter e do Map. */

import { type FlowSettingsOf, needsOperand } from "trama-engine/editor";
import { comparisonText } from "./comparison-texts";
import { chosen, type Part, text } from "./flow-phrase-parts";
import { namedText } from "./google-files-phrases";

export function filterPhrase({
  list,
  column,
  kind,
  comparison,
  operand,
}: FlowSettingsOf<"filter">): Array<Part<FlowSettingsOf<"filter">>> {
  if (list === null) return [text("Filtrar a lista "), chosen("list", undefined)];
  if (column === null || comparison === null) {
    return [text(`Filtrar ${list} por `), chosen("column", column ?? undefined)];
  }
  const test = `De ${list}, fica o item em que ${column} ${comparisonText(comparison, kind)}`;
  if (!needsOperand(comparison)) return [text(test)];
  return [text(`${test} `), chosen("operand", namedText(operand))];
}

export function mapPhrase({
  list,
  columns,
}: FlowSettingsOf<"map">): Array<Part<FlowSettingsOf<"map">>> {
  if (list === null) return [text("Mudar a lista "), chosen("list", undefined)];
  const names = columns.flatMap(({ name }) => (name === "" ? [] : [name]));
  return [text(`Cada item de ${list} sai com `), chosen("columns", names.join(", "))];
}
