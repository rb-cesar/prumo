import type { FlowField } from "trama-engine/editor";

type ChipTrayProps = {
  label: string;
  fields: readonly FlowField[];
  onPick: (field: FlowField) => void;
};

/** Os dados que chegaram, para pôr num campo com um toque. */
export function ChipTray({ label, fields, onPick }: ChipTrayProps) {
  if (fields.length === 0) return null;
  return (
    <fieldset className="chip-tray">
      <legend className="sr-only">Dados para {label}</legend>
      {fields.map((field) => (
        <button
          key={field.name}
          className="data-chip"
          type="button"
          // O toque não pode tirar o cursor do campo: é nele que o dado entra.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onPick(field)}
        >
          {field.name}
        </button>
      ))}
    </fieldset>
  );
}
