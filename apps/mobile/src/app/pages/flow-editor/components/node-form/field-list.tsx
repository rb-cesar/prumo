import type { FlowFieldKind, NodeOutputField } from "trama-engine/editor";
import { Icon } from "@/app/components/atoms/icon";

export const KIND_LABELS: ReadonlyArray<readonly [FlowFieldKind, string]> = [
  ["text", "texto"],
  ["number", "número"],
  ["date", "data"],
  ["time", "hora"],
  ["list", "lista"],
];

type FieldListProps = {
  fields: readonly NodeOutputField[];
  onChange: (fields: NodeOutputField[]) => void;
};

/** Os campos que saem de um Node, um por linha. */
export function FieldList({ fields, onChange }: FieldListProps) {
  const change = (index: number, field: NodeOutputField) =>
    onChange(fields.map((other, position) => (position === index ? field : other)));

  return (
    <div className="stack">
      {fields.map((field, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: o nome muda enquanto se digita
        <div className="node-field" key={index}>
          <input
            className="input"
            aria-label={`Nome do campo ${index + 1}`}
            autoCapitalize="off"
            autoComplete="off"
            value={field.name}
            onChange={(event) => change(index, { ...field, name: event.target.value })}
          />
          <select
            className="select"
            aria-label={`Tipo do campo ${index + 1}`}
            value={field.kind}
            onChange={(event) =>
              change(index, { ...field, kind: event.target.value as FlowFieldKind })
            }
          >
            {KIND_LABELS.map(([kind, label]) => (
              <option key={kind} value={kind}>
                {label}
              </option>
            ))}
          </select>
          <button
            className="flow-round-button"
            type="button"
            data-tone="neg"
            aria-label={`Tirar o campo ${field.name}`}
            onClick={() => onChange(fields.filter((_, position) => position !== index))}
          >
            <Icon name="trash" size={16} />
          </button>
        </div>
      ))}
      <button
        className="btn btn-secondary btn-block"
        type="button"
        onClick={() => onChange([...fields, { name: `campo${fields.length + 1}`, kind: "text" }])}
      >
        <Icon name="plus" />
        Novo campo
      </button>
    </div>
  );
}
