/* Filter: fica só com os itens de uma lista que passam numa comparação, sem código. */

import { z } from "zod";
import { type BlockResult, defineTreatment, failed } from "../kernel/block.ts";
import {
  COMPARISONS_BY_KIND,
  compare,
  comparisonSchema,
  needsOperand,
} from "../model/comparison.ts";
import { type FlowData, type FlowField, flowFieldKindSchema } from "../model/data.ts";
import { listOf, namedItem } from "../model/list.ts";
import { fieldNeededBy, isBlank, resolveValue, valueSourceSchema } from "../model/value-source.ts";

const settingsSchema = z.object({
  /** O campo que traz a lista. */
  list: z.string().nullable(),
  /** A coluna olhada em cada item. */
  column: z.string().nullable(),
  kind: flowFieldKindSchema,
  comparison: comparisonSchema.nullable(),
  /** Com o que comparar: escrito, ou um dado que chega fora da lista. */
  operand: valueSourceSchema.nullable(),
});
export type FilterSettings = z.output<typeof settingsSchema>;

function isIncomplete({ list, column, kind, comparison, operand }: FilterSettings): boolean {
  if (list === null || column === null || column.trim() === "" || comparison === null) return true;
  if (!COMPARISONS_BY_KIND[kind].includes(comparison)) return true;
  return needsOperand(comparison) && (operand === null || isBlank(operand));
}

function neededFields({ list, kind, comparison, operand }: FilterSettings): FlowField[] {
  const compared = comparison !== null && needsOperand(comparison) ? operand : null;
  const needed = list === null ? [] : [{ name: list, kind: "list" as const }];
  return [...needed, ...fieldNeededBy(compared, kind)];
}

function filtered(settings: FilterSettings, input: FlowData): BlockResult {
  const { list, column, kind, comparison, operand } = settings;
  const items = list === null ? null : listOf(input, list);
  if (list === null || column === null || comparison === null || items === null) {
    return failed("invalid-data", "Não chegou a lista para filtrar.");
  }
  const expected = resolveValue(operand, input);
  const kept: typeof items = [];
  for (const item of items) {
    const named = namedItem(item);
    if (named === null) return failed("invalid-data", "A lista não tem colunas com nome.");
    const passed = compare(named[column] ?? null, comparison, expected, kind);
    // Um item que não dá para comparar não pode sumir calado.
    if (passed === null && expected !== null) {
      return failed("invalid-data", `“${column}” de um item não serve para comparar.`);
    }
    if (passed) kept.push(item);
  }
  return { kind: "continue", port: "out", output: { ...input, [list]: kept } };
}

export const filterNode = defineTreatment({
  type: "filter",
  family: "treatment",
  settings: settingsSchema,
  initialSettings: { list: null, column: null, kind: "text", comparison: null, operand: null },
  ports: ["out"],
  keepsSample: true,
  isIncomplete,
  needs: neededFields,
  apply: filtered,
  run: async ({ settings, input }) => filtered(settings, input),
});
