import type { Comparison, FlowFieldKind } from "trama-engine/editor";
import { COMPARISONS_BY_KIND, needsOperand } from "trama-engine/editor";
import { type FieldContext, type FieldSpec, type Settings, valueField } from "./field-spec";

const COMPARISONS: Record<Comparison, string> = {
  equals: "for igual a",
  differs: "for diferente de",
  contains: "contiver",
  greater: "for maior que",
  less: "for menor que",
  "at-least": "for pelo menos",
  "at-most": "for no máximo",
  empty: "estiver vazio",
  filled: "estiver preenchido",
};

export function conditionFields(settings: Settings, { kinds }: FieldContext): FieldSpec[] {
  const kind = (settings.kind as FlowFieldKind | undefined) ?? "text";
  const comparison = settings.comparison as Comparison | null;
  const field: FieldSpec = {
    input: "choice",
    key: "field",
    label: "Se o campo",
    options: Object.keys(kinds).map((name) => ({ value: name, label: name })),
    emptyHint: "Ligue um card antes deste.",
    read: (current) => String(current.field ?? ""),
    // O tipo do campo escolhido decide como ele se compara.
    write: (current, name) => ({ ...current, field: name, kind: kinds[name] ?? "text" }),
  };
  const how: FieldSpec = {
    input: "choice",
    key: "comparison",
    label: "Quando ele",
    options: COMPARISONS_BY_KIND[kind].map((value) => ({ value, label: COMPARISONS[value] })),
    read: (current) => String(current.comparison ?? ""),
    write: (current, value) => ({ ...current, comparison: value }),
  };
  const operand = comparison !== null && needsOperand(comparison);
  return [field, how, ...(operand ? [valueField("operand", "Este valor", kind as "text")] : [])];
}
