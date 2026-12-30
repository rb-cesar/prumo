/* A frase da Condição. */

import { type FlowSettingsOf, needsOperand } from "trama-engine/editor";
import { comparisonText } from "./comparison-texts";
import { chosen, type Part, text } from "./flow-phrase-parts";
import { namedText } from "./google-files-phrases";

export function conditionPhrase({
  field,
  kind,
  comparison,
  operand,
}: FlowSettingsOf<"condition">): Array<Part<FlowSettingsOf<"condition">>> {
  if (field === null || comparison === null) {
    return [text("Se "), chosen("field", field ?? undefined)];
  }
  const test = `Se ${field} ${comparisonText(comparison, kind)}`;
  if (!needsOperand(comparison)) return [text(test)];
  return [text(`${test} `), chosen("operand", namedText(operand))];
}
