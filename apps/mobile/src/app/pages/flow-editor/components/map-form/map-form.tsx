import { useRef } from "react";
import type { FlowDiagram, FlowField, FlowNodeOf, MapColumn } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import { PluginForm } from "../plugin-form";
import { arrivingLists, ListSelect } from "../plugin-form/list-select";

type MapFormProps = {
  node: FlowNodeOf<"map">;
  diagram: FlowDiagram;
  incoming: readonly FlowField[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"map">) => void;
};

/** A coluna que sai igual à que entra. */
const sameColumn = ({ name, kind }: FlowField): MapColumn => ({
  name,
  value: { from: "template", parts: [{ field: name, kind }] },
});

/** A folha do Map: qual lista e, para cada item, as colunas que saem. */
export function MapForm({ node, diagram, incoming, isNew, onChange }: MapFormProps) {
  const { list, columns } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"map">["settings"]>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });
  const changeColumn = (index: number, column: Partial<MapColumn>) =>
    change({
      columns: columns.map((other, position) =>
        position === index ? { ...other, ...column } : other,
      ),
    });
  const lists = arrivingLists(diagram, node.id);
  const available = lists.find(({ name }) => name === list)?.columns ?? [];
  /** Cada campo guarda o próprio cursor: tirar um do meio não pode trocar o conteúdo dos outros. */
  const keys = useRef<string[]>([]);
  while (keys.current.length < columns.length) keys.current.push(crypto.randomUUID());

  /** Começa com todas as colunas, e a pessoa tira ou muda o que quiser. */
  function pickList(name: string | null): void {
    const found = lists.find((candidate) => candidate.name === name)?.columns ?? [];
    const kept = found.length === 0 ? [{ name: "", value: null }] : found.map(sameColumn);
    change({ list: name, columns: kept });
  }

  return (
    <PluginForm plugin="condition" incoming={incoming} showsMissing={!isNew}>
      <ListSelect value={list} lists={lists} incoming={incoming} onChange={pickList} />
      {list === null ? null : (
        <PluginForm plugin="condition" incoming={available} showsMissing={!isNew}>
          <p className="small muted">As colunas de cada item que sai.</p>
          {columns.map((column, index) => (
            <div className="stack" key={keys.current[index]}>
              <Field label={`Nome da coluna ${index + 1}`}>
                <Field.Input
                  autoCapitalize="off"
                  value={column.name}
                  onChange={(name) => changeColumn(index, { name })}
                />
              </Field>
              <PluginForm.Text
                label={`Valor da coluna ${index + 1}`}
                value={column.value}
                isRequired
                onChange={(value) => changeColumn(index, { value })}
              />
              {columns.length === 1 ? null : (
                <button
                  className="more-toggle"
                  type="button"
                  onClick={() => {
                    keys.current.splice(index, 1);
                    change({ columns: columns.filter((_, position) => position !== index) });
                  }}
                >
                  Tirar coluna {index + 1}
                </button>
              )}
            </div>
          ))}
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => change({ columns: [...columns, { name: "", value: null }] })}
          >
            + Coluna
          </button>
        </PluginForm>
      )}
    </PluginForm>
  );
}
