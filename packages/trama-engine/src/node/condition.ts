/*
 * A Condição: olha um dado que chegou e manda o fluxo pelo Sim ou pelo Não, sem código. Os dados
 * seguem como chegaram.
 */

import { z } from "zod";
import { type BlockResult, defineTreatment, failed } from "../kernel/block.ts";
import {
  COMPARISONS_BY_KIND,
  type Comparison,
  compare,
  comparisonSchema,
  needsOperand,
} from "../model/comparison.ts";
import { type FlowData, type FlowField, flowFieldKindSchema } from "../model/data.ts";
import { fieldNeededBy, isBlank, resolveValue, valueSourceSchema } from "../model/value-source.ts";

const settingsSchema = z.object({
  /** O dado olhado; `null` enquanto a pessoa não escolheu. */
  field: z.string().nullable(),
  kind: flowFieldKindSchema,
  comparison: comparisonSchema.nullable(),
  /** Com o que comparar; não é usado em "está vazio". */
  operand: valueSourceSchema.nullable(),
});
export type ConditionSettings = z.output<typeof settingsSchema>;

function isIncomplete({ field, kind, comparison, operand }: ConditionSettings): boolean {
  if (field === null || comparison === null) return true;
  if (!COMPARISONS_BY_KIND[kind].includes(comparison)) return true;
  return needsOperand(comparison) && (operand === null || isBlank(operand));
}

function neededFields({ field, kind, comparison, operand }: ConditionSettings): FlowField[] {
  const compared = comparison !== null && needsOperand(comparison) ? operand : null;
  return [...(field === null ? [] : [{ name: field, kind }]), ...fieldNeededBy(compared, kind)];
}

function decide(settings: ConditionSettings, input: FlowData): BlockResult {
  const { field, kind, comparison, operand } = settings;
  if (field === null || comparison === null) return failed("invalid-data");
  const expected = resolveValue(operand, input);
  const passed = compare(input[field] ?? null, comparison, expected, kind);
  // Sem com o que comparar, o caminho é o "Não"; um dado de outro tipo é um erro de montagem.
  if (passed === null && expected !== null)
    return failed("invalid-data", `O dado “${field}” não serve aqui.`);
  return { kind: "continue", port: passed ? "yes" : "no", output: input };
}

export const conditionNode = defineTreatment({
  type: "condition",
  family: "treatment",
  settings: settingsSchema,
  initialSettings: { field: null, kind: "text", comparison: null, operand: null },
  actions: [
    {
      operation: "condition",
      title: "Se",
      purpose: "Separa em dois caminhos, sim e não.",
      params: [
        { name: "field", label: "Se o campo", kind: "arriving-field", required: true },
        { name: "comparison", label: "Quando ele", kind: "comparison", required: true },
        {
          name: "operand",
          label: "Este valor",
          kind: "operand",
          required: true,
          when: ({ comparison }) =>
            typeof comparison === "string" && needsOperand(comparison as Comparison),
        },
      ],
    },
  ],
  ports: ["yes", "no"],
  isIncomplete,
  needs: neededFields,
  apply: decide,
  run: async ({ settings, input }) => decide(settings, input),
});
