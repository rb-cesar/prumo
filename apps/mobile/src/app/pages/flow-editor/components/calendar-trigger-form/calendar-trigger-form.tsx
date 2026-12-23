import type { CalendarTriggerEvent, FlowNodeOf } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import type { PhrasePart } from "@/app/shared/flow-block-phrase";
import { CalendarSelect } from "../calendar-select";

const EVENT_LABELS: ReadonlyArray<readonly [CalendarTriggerEvent, string]> = [
  ["created", "for criado"],
  ["changed", "mudar"],
  ["starting", "estiver para começar"],
];

const MINUTES_LABELS = [
  [10, "10 minutos"],
  [30, "30 minutos"],
  [60, "1 hora"],
] as const;

type CalendarTriggerFormProps = {
  node: FlowNodeOf<"calendar-trigger">;
  phrase: readonly PhrasePart[];
  onChange: (node: FlowNodeOf<"calendar-trigger">) => void;
};

/** O Trigger da Google Agenda: o que acontece e em qual agenda. A frase se completa sozinha. */
export function CalendarTriggerForm({ node, phrase, onChange }: CalendarTriggerFormProps) {
  const { event, calendar, minutesBefore } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"calendar-trigger">["settings"]>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  return (
    <>
      <p className="phrase">
        {phrase.map((part, index) =>
          part.kind === "text" ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: os pedaços de uma frase não mudam de lugar
            <span key={index}>{part.text}</span>
          ) : (
            <strong key={part.key}>{part.isMissing ? "…" : part.text}</strong>
          ),
        )}
      </p>
      <Field label="Quando">
        <Field.Select
          value={event ?? ""}
          onChange={(value) => change({ event: (value || null) as CalendarTriggerEvent | null })}
        >
          <option value="">Escolher…</option>
          {EVENT_LABELS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Field.Select>
      </Field>
      {event === "starting" ? (
        <Field label="Antes">
          <Field.Select
            value={String(minutesBefore)}
            onChange={(value) => change({ minutesBefore: Number(value) as typeof minutesBefore })}
          >
            {MINUTES_LABELS.map(([minutes, label]) => (
              <option key={minutes} value={minutes}>
                {label}
              </option>
            ))}
          </Field.Select>
        </Field>
      ) : null}
      <CalendarSelect value={calendar} onChange={(value) => change({ calendar: value })} />
      <p className="small muted">Sai: evento, título, dia, início, fim, local, descrição.</p>
    </>
  );
}
