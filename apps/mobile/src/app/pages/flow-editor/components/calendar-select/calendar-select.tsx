import { Field } from "@/app/components/molecules/field";
import { type CalendarChoice, useCalendarSelect } from "./use-calendar-select";

type CalendarSelectProps = {
  value: CalendarChoice | null;
  onChange: (value: CalendarChoice | null) => void;
};

/** Em qual agenda. Sem conta conectada, diz onde conectar. */
export function CalendarSelect({ value, onChange }: CalendarSelectProps) {
  const { view, actions } = useCalendarSelect(value, onChange);
  return (
    <>
      <Field label="Agenda">
        <Field.Select value={value?.id ?? ""} onChange={actions.choose}>
          <option value="">Escolher…</option>
          {view.calendars.map((calendar) => (
            <option key={calendar.id} value={calendar.id}>
              {calendar.name}
            </option>
          ))}
        </Field.Select>
      </Field>
      {view.isEmpty ? (
        <p className="small muted">Conecte a Google Agenda em Flow, aba Conexões, para escolher.</p>
      ) : null}
    </>
  );
}
