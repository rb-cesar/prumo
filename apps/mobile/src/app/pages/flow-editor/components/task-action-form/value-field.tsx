import type { FlowField, ValueSource } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";

const FIXED = "fixed";

type ValueFieldProps = {
  label: string;
  kind: "date" | "number";
  value: ValueSource | null;
  /** O que chega do Node anterior. */
  incoming: readonly FlowField[];
  onChange: (value: ValueSource | null) => void;
};

/** De onde vem o valor de um campo: um campo que chegou, ou o que se escreve aqui. */
export function ValueField({ label, kind, value, incoming, onChange }: ValueFieldProps) {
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
          <option value="">Escolher…</option>
          {fields.map(({ name }) => (
            <option key={name} value={`field:${name}`}>
              {name}, do Node anterior
            </option>
          ))}
          <option value={FIXED}>Escrever aqui</option>
        </Field.Select>
      </Field>
      {value?.from !== "fixed" ? null : (
        <Field label={kind === "date" ? "Dia" : "Novo valor, em reais"}>
          <Field.Input
            type={kind}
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
