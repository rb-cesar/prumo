import type {
  CalendarActionSettings,
  CalendarOperation,
  FlowField,
  FlowNodeOf,
} from "trama-engine/editor";
import { Switch } from "@/app/components/atoms/switch";
import { Field } from "@/app/components/molecules/field";
import { asValueSource } from "@/app/shared/as-value-source";
import { CalendarSelect } from "../calendar-select";
import { OperationChoice } from "../operation-choice";
import { ValueField } from "../value-field";
import { ExtraFields } from "./extra-fields";

const OPERATIONS: ReadonlyArray<readonly [CalendarOperation, string, string]> = [
  ["create", "Criar evento", "um evento novo"],
  ["change", "Mudar evento", "um evento que chegou pelo fluxo"],
];

const DURATIONS = [
  [30, "30 minutos"],
  [60, "1 hora"],
  [120, "2 horas"],
] as const;

type CalendarActionFormProps = {
  node: FlowNodeOf<"calendar-action">;
  incoming: readonly FlowField[];
  onChange: (node: FlowNodeOf<"calendar-action">) => void;
};

/** A Action da Google Agenda: primeiro o que fazer, depois cada campo, fixo ou do Node anterior. */
export function CalendarActionForm({ node, incoming, onChange }: CalendarActionFormProps) {
  const { operation, calendar, event, title, day, time, isAllDay, duration } = node.settings;
  const change = (settings: Partial<CalendarActionSettings>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  if (operation === null) {
    /** Se o evento já chega pelo fluxo, vem escolhido. */
    const arrived = incoming.some((field) => field.name === "evento");
    return (
      <OperationChoice
        question="O que fazer na agenda?"
        operations={OPERATIONS}
        onPick={(choice) =>
          change({
            operation: choice,
            event: choice === "change" && arrived ? { from: "field", name: "evento" } : null,
            duration: choice === "create" ? 60 : null,
          })
        }
      />
    );
  }

  const isNew = operation === "create";
  const emptyText = isNew ? "Escolher…" : "Não muda";

  return (
    <>
      {isNew ? (
        <CalendarSelect value={calendar} onChange={(value) => change({ calendar: value })} />
      ) : (
        <>
          <p className="small muted">Só muda o que você preencher.</p>
          <ValueField
            label="Evento"
            fixedLabel="Evento"
            kind="text"
            value={event}
            incoming={incoming}
            onChange={(value) => change({ event: value })}
          />
        </>
      )}
      <ValueField
        label="Título"
        fixedLabel="Texto do título"
        kind="text"
        value={asValueSource(title)}
        incoming={incoming}
        emptyText={emptyText}
        onChange={(value) => change({ title: value })}
      />
      <ValueField
        label="Dia"
        fixedLabel="Qual dia"
        kind="date"
        value={day}
        incoming={incoming}
        emptyText={emptyText}
        onChange={(value) => change({ day: value })}
      />
      <div className="row between">
        <span className="small">Dia inteiro</span>
        <Switch
          label="Dia inteiro"
          isOn={isAllDay}
          onToggle={() => change({ isAllDay: !isAllDay })}
        />
      </div>
      {isAllDay ? null : (
        <>
          <ValueField
            label="Hora"
            fixedLabel="Qual hora"
            kind="time"
            value={time}
            incoming={incoming}
            emptyText={emptyText}
            onChange={(value) => change({ time: value })}
          />
          <Field label="Duração">
            <Field.Select
              value={String(duration ?? "")}
              onChange={(value) =>
                change({ duration: value === "" ? null : (Number(value) as typeof duration) })
              }
            >
              {isNew ? null : <option value="">Não muda</option>}
              {DURATIONS.map(([minutes, label]) => (
                <option key={minutes} value={minutes}>
                  {label}
                </option>
              ))}
            </Field.Select>
          </Field>
        </>
      )}
      <ExtraFields
        settings={node.settings}
        incoming={incoming}
        emptyText={isNew ? "Nenhum" : "Não muda"}
        onChange={change}
      />
    </>
  );
}
