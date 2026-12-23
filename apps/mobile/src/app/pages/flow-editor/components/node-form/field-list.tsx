import type { FlowFieldKind, NodeInputField } from "trama-engine/editor";
import { Icon } from "@/app/components/atoms/icon";

const KIND_LABELS: ReadonlyArray<readonly [FlowFieldKind, string]> = [
  ["text", "texto"],
  ["number", "número"],
  ["date", "data"],
  ["time", "hora"],
];

const EXAMPLE_INPUT_TYPES: Record<FlowFieldKind, string> = {
  text: "text",
  number: "number",
  date: "date",
  time: "time",
};

export type EditedField = {
  name: string;
  kind: FlowFieldKind;
  example?: NodeInputField["example"];
};

const exampleOf = (kind: FlowFieldKind, written: string) =>
  kind === "number" ? Number(written) : written;

type FieldListProps = {
  fields: readonly EditedField[];
  /** Os campos que entram têm um exemplo cada um. */
  hasExample: boolean;
  onChange: (fields: EditedField[]) => void;
};

/** Os campos que entram ou que saem de um Node, um por linha. */
export function FieldList({ fields, hasExample, onChange }: FieldListProps) {
  const change = (index: number, field: EditedField) =>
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
            onChange={(event) => {
              const kind = event.target.value as FlowFieldKind;
              change(index, hasExample ? { ...field, kind, example: "" } : { ...field, kind });
            }}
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
          {hasExample ? (
            <input
              className="input node-field-example"
              aria-label={`Exemplo de ${field.name}`}
              type={EXAMPLE_INPUT_TYPES[field.kind]}
              placeholder="exemplo"
              value={String(field.example ?? "")}
              onChange={(event) =>
                change(index, { ...field, example: exampleOf(field.kind, event.target.value) })
              }
            />
          ) : null}
        </div>
      ))}
      <button
        className="btn btn-secondary btn-block"
        type="button"
        onClick={() =>
          onChange([
            ...fields,
            { name: `campo${fields.length + 1}`, kind: "text", ...(hasExample && { example: "" }) },
          ])
        }
      >
        <Icon name="plus" />
        Novo campo
      </button>
    </div>
  );
}
