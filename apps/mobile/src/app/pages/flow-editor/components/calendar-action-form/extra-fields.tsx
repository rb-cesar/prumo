import type { CalendarActionSettings, FlowField } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import { asValueSource } from "@/app/shared/as-value-source";
import { ValueField } from "../value-field";

const REMINDERS = [
  [10, "10 minutos antes"],
  [30, "30 minutos antes"],
  [60, "1 hora antes"],
] as const;

type ExtraFieldsProps = {
  settings: CalendarActionSettings;
  incoming: readonly FlowField[];
  emptyText: string;
  onChange: (settings: Partial<CalendarActionSettings>) => void;
};

/** Os campos opcionais, recolhidos. */
export function ExtraFields({ settings, incoming, emptyText, onChange }: ExtraFieldsProps) {
  const { description, location, reminder } = settings;
  const isFilled = description !== null || location !== null || reminder !== null;
  return (
    <details open={isFilled}>
      <summary className="small">Descrição, local e lembrete</summary>
      <ValueField
        label="Descrição"
        fixedLabel="Texto da descrição"
        kind="text"
        value={asValueSource(description)}
        incoming={incoming}
        emptyText={emptyText}
        onChange={(value) => onChange({ description: value })}
      />
      <ValueField
        label="Local"
        fixedLabel="Texto do local"
        kind="text"
        value={asValueSource(location)}
        incoming={incoming}
        emptyText={emptyText}
        onChange={(value) => onChange({ location: value })}
      />
      <Field label="Lembrete">
        <Field.Select
          value={String(reminder ?? "")}
          onChange={(value) =>
            onChange({ reminder: value === "" ? null : (Number(value) as typeof reminder) })
          }
        >
          <option value="">{emptyText}</option>
          {REMINDERS.map(([minutes, label]) => (
            <option key={minutes} value={minutes}>
              {label}
            </option>
          ))}
        </Field.Select>
      </Field>
    </details>
  );
}
