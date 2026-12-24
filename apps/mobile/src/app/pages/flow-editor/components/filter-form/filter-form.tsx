import {
  COMPARISONS_BY_KIND,
  type Comparison,
  type FilterSettings,
  type FlowDiagram,
  type FlowField,
  type FlowNodeOf,
  needsOperand,
} from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import { comparisonText } from "@/app/shared/comparison-texts";
import { PluginForm } from "../plugin-form";
import { arrivingLists, ListSelect } from "../plugin-form/list-select";

type FilterFormProps = {
  node: FlowNodeOf<"filter">;
  diagram: FlowDiagram;
  incoming: readonly FlowField[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"filter">) => void;
};

/** A folha do Filter: qual lista, qual coluna e o que o item precisa ter para ficar. */
export function FilterForm({ node, diagram, incoming, isNew, onChange }: FilterFormProps) {
  const { list, column, kind, comparison, operand } = node.settings;
  const change = (settings: Partial<FilterSettings>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });
  const lists = arrivingLists(diagram, node.id);
  const columns = lists.find(({ name }) => name === list)?.columns ?? [];

  function pickColumn(name: string | null): void {
    const nextKind = columns.find((candidate) => candidate.name === name)?.kind ?? "text";
    const isSameKind = nextKind === kind;
    change({
      column: name,
      kind: nextKind,
      comparison: isSameKind ? comparison : null,
      operand: isSameKind ? operand : null,
    });
  }

  return (
    <PluginForm plugin="condition" incoming={incoming} showsMissing={!isNew}>
      <ListSelect
        value={list}
        lists={lists}
        incoming={incoming}
        onChange={(name) => change({ list: name, column: null, comparison: null, operand: null })}
      />
      {list === null ? null : columns.length === 0 ? (
        // Sem exemplo da lista, o nome da coluna é escrito.
        <Field label="Coluna">
          <Field.Input value={column ?? ""} onChange={(name) => change({ column: name || null })} />
        </Field>
      ) : (
        <PluginForm.Select
          label="Coluna"
          value={column}
          options={columns.map(({ name }) => [name, name])}
          isRequired
          onChange={pickColumn}
        />
      )}
      {column === null ? null : (
        <PluginForm.Select
          label="Fica o item que"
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
      <p className="small muted">A lista segue com o mesmo nome, só com os itens que passam.</p>
    </PluginForm>
  );
}
