import { arrivingFields, columnsOf, type FlowDiagram, type FlowField } from "trama-engine/editor";
import { fieldIssue } from "./field-issue";
import { SelectField } from "./select-field";

/** As listas que chegam a um Node, cada uma com as colunas vistas no exemplo dela. */
export function arrivingLists(diagram: FlowDiagram, nodeId: string) {
  return arrivingFields(diagram, nodeId)
    .filter((field) => field.kind === "list")
    .map((field) => ({ name: field.name, columns: columnsOf(field.example) }));
}

type ListSelectProps = {
  value: string | null;
  lists: ReadonlyArray<{ name: string }>;
  incoming: readonly FlowField[];
  onChange: (name: string | null) => void;
};

/** Qual lista o Node trata. */
export function ListSelect({ value, lists, incoming, onChange }: ListSelectProps) {
  const names = lists.map(({ name }) => name);
  // Uma lista que deixou de chegar continua à mostra, para a pessoa trocar.
  if (value !== null && !names.includes(value)) names.push(value);
  const issue = value === null ? null : fieldIssue(incoming, { name: value, kind: "list" });

  if (names.length === 0) {
    return (
      <p className="small muted">
        Nenhuma lista chega aqui. Devolva uma no Node anterior, como return {"{ linhas }"}.
      </p>
    );
  }
  return (
    <>
      <SelectField
        label="Lista"
        value={value}
        options={names.map((name) => [name, name])}
        isRequired
        onChange={onChange}
      />
      {issue === null ? null : <p className="field-issue">{issue}</p>}
    </>
  );
}
