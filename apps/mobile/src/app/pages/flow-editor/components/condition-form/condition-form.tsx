import {
  COMPARISONS_BY_KIND,
  type Comparison,
  type ConditionSettings,
  type FlowField,
  type FlowNodeOf,
  needsOperand,
} from "trama-engine/editor";
import { comparisonText } from "@/app/shared/comparison-texts";
import { PluginForm } from "../plugin-form";
import { fieldIssue } from "../plugin-form/field-issue";

type ConditionFormProps = {
  node: FlowNodeOf<"condition">;
  incoming: readonly FlowField[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"condition">) => void;
};

/** A folha da Condição: qual dado, qual comparação e com o quê. */
export function ConditionForm({ node, incoming, isNew, onChange }: ConditionFormProps) {
  const { field, kind, comparison, operand } = node.settings;
  const change = (settings: Partial<ConditionSettings>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });
  const issue = field === null ? null : fieldIssue(incoming, { name: field, kind });
  const names = incoming.map(({ name }) => name);
  // Um dado que deixou de chegar continua à mostra, para a pessoa trocar.
  if (field !== null && !names.includes(field)) names.push(field);

  /** Trocar para um dado de outro tipo recomeça a comparação. */
  function pickField(name: string | null): void {
    const picked = incoming.find((candidate) => candidate.name === name);
    const nextKind = picked?.kind ?? kind;
    const isSameKind = nextKind === kind;
    change({
      field: name,
      kind: nextKind,
      comparison: isSameKind ? comparison : null,
      operand: isSameKind ? operand : null,
    });
  }

  if (incoming.length === 0 && field === null) {
    return <p className="small muted">Nada chega ainda. Ligue um Trigger ou um Node antes.</p>;
  }

  return (
    <PluginForm plugin="condition" incoming={incoming} showsMissing={!isNew}>
      <PluginForm.Select
        label="Se o dado"
        value={field}
        options={names.map((name) => [name, name])}
        isRequired
        onChange={pickField}
      />
      {issue === null ? null : <p className="field-issue">{issue}</p>}
      {field === null ? null : (
        <PluginForm.Select
          label="Comparação"
          value={comparison}
          options={COMPARISONS_BY_KIND[kind].map((value) => [value, comparisonText(value, kind)])}
          isRequired
          onChange={(value) => change({ comparison: value as Comparison | null })}
        />
      )}
      {comparison === null || !needsOperand(comparison) ? null : (
        <PluginForm.Value
          label="Valor para comparar"
          kind={kind}
          value={operand}
          isRequired
          onChange={(value) => change({ operand: value })}
        />
      )}
      <p className="small muted">
        Se for verdade, o fluxo segue por <strong>Sim</strong>; senão, por <strong>Não</strong>. Os
        dados passam como chegaram.
      </p>
    </PluginForm>
  );
}
