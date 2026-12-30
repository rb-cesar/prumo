/* Como cada comparação se lê, conforme o tipo do dado. */

import type { Comparison, FlowFieldKind } from "trama-engine/editor";

const USUAL: Record<Comparison, string> = {
  equals: "é igual a",
  differs: "é diferente de",
  contains: "contém",
  greater: "é maior que",
  less: "é menor que",
  "at-least": "é pelo menos",
  "at-most": "é no máximo",
  empty: "está vazio",
  filled: "está preenchido",
};

/** Datas e horas não são "maiores": vêm depois. */
const IN_TIME: Partial<Record<Comparison, string>> = {
  equals: "é",
  differs: "não é",
  greater: "é depois de",
  less: "é antes de",
};

export function comparisonText(comparison: Comparison, kind: FlowFieldKind): string {
  const own = kind === "date" || kind === "time" ? IN_TIME[comparison] : undefined;
  return own ?? USUAL[comparison];
}
