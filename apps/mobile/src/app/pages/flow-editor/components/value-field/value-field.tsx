import type { FlowField, FlowFieldKind, ValueSource } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";

const FIXED = "fixed";

const INPUT_TYPES: Record<FlowFieldKind, string> = {
  text: "text",
  number: "number",
  date: "date",
  time: "time",
  list: "text",
};

type ValueFieldProps = {
  label: string;
  kind: FlowFieldKind;
  value: ValueSource | null;
  /** O que chega do Node anterior. */
  incoming: readonly FlowField[];
  /** O rótulo do campo onde se escreve. */
  fixedLabel: string;
  /** O que a opção vazia diz. */
  emptyText?: string;
  /** Sem "Escrever aqui": o valor só faz sentido se chegar pelo fluxo. */
  isFromFlowOnly?: boolean;
  onChange: (value: ValueSource | null) => void;
};

/** De onde vem o valor de um campo: um campo que chegou, ou o que se escreve aqui. */
export function ValueField(props: ValueFieldProps) {
  const {
    label,
    kind,
    value,
    incoming,
    fixedLabel,
    emptyText = "Escolher…",
    isFromFlowOnly,
    onChange,
  } = props;
  const fields = incoming.filter((field) => field.kind === kind);
  const selected = value === null ? "" : value.from === "fixed" ? FIXED : `field:${value.name}`;

  function choose(choice: string): void {
    if (choice === "") onChange(null);
    else if (choice === FIXED) onChange({ from: "fixed", value: "" });
    else onChange({ from: "field", name: choice.slice("field:".length) });
  }

  return (
    <>
      <Field label={label}>
        <Field.Select value={selected} onChange={choose}>
          <option value="">{emptyText}</option>
          {fields.map(({ name }) => (
            <option key={name} value={`field:${name}`}>
              {name}, do Node anterior
            </option>
          ))}
          {isFromFlowOnly ? null : <option value={FIXED}>Escrever aqui</option>}
        </Field.Select>
      </Field>
      {value?.from !== "fixed" ? null : (
        <Field label={fixedLabel}>
          <Field.Input
            type={INPUT_TYPES[kind]}
            value={String(value.value)}
            onChange={(written) =>
              onChange({
                from: "fixed",
                value: kind === "number" && written !== "" ? Number(written) : written,
              })
            }
          />
        </Field>
      )}
    </>
  );
}
