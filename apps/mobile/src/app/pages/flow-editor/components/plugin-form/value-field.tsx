import { useId } from "react";
import type { FlowFieldKind, ValueSource } from "trama-engine/editor";
import { ChipTray } from "./chip-tray";
import { usePluginForm } from "./context";
import { DataChip } from "./data-chip";
import { fieldIssue } from "./field-issue";

type ValueFieldProps = {
  label: string;
  kind: FlowFieldKind;
  value: ValueSource | null;
  isRequired?: boolean;
  /** Sem escrever: o valor só faz sentido se chegar pelo fluxo. */
  isFromFlowOnly?: boolean;
  onChange: (value: ValueSource | null) => void;
};

/** Um valor só, sem mistura: um número, um dia, uma hora ou um texto. o dado que chegou, num toque, ou o escrito aqui. */
export function ValueField(props: ValueFieldProps) {
  const { label, kind, value, isRequired, isFromFlowOnly, onChange } = props;
  const id = useId();
  const { incoming, showsMissing } = usePluginForm();
  const offered = incoming.filter((field) => field.kind === kind);
  let issue = value?.from === "field" ? fieldIssue(incoming, { name: value.name, kind }) : null;
  if (value === null && isRequired && showsMissing) issue = "Falta preencher.";

  function renderBox() {
    if (value?.from === "field") {
      return (
        <div className="input template-box">
          <DataChip name={value.name} isWrong={issue !== null} onRemove={() => onChange(null)} />
        </div>
      );
    }
    if (isFromFlowOnly) {
      const hint = offered.length === 0 ? "Nada do que chega serve aqui" : "Toque num dado abaixo";
      return <div className="input template-box muted">{hint}</div>;
    }
    return (
      <input
        className="input"
        aria-labelledby={id}
        aria-invalid={issue !== null}
        type={kind}
        inputMode={kind === "number" ? "decimal" : undefined}
        value={String(value?.value ?? "")}
        onChange={({ target }) => {
          const written = target.value;
          if (written === "") onChange(null);
          else onChange({ from: "fixed", value: kind === "number" ? Number(written) : written });
        }}
      />
    );
  }

  return (
    <fieldset className="field plain-fieldset" aria-labelledby={id}>
      <span className="field-label" id={id}>
        {label}
      </span>
      {renderBox()}
      <ChipTray
        label={label}
        fields={offered.filter((field) => value?.from !== "field" || field.name !== value.name)}
        onPick={(field) => onChange({ from: "field", name: field.name })}
      />
      {issue === null ? null : <p className="field-issue">{issue}</p>}
    </fieldset>
  );
}
