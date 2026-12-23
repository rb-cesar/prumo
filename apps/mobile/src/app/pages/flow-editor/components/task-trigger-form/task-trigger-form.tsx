import type { FlowNodeOf, TaskTriggerEvent } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import { DAYS_BEFORE_LABELS, type PhrasePart } from "@/app/shared/flow-block-phrase";

const EVENT_LABELS: ReadonlyArray<readonly [TaskTriggerEvent, string]> = [
  ["completed", "concluída"],
  ["reopened", "reaberta"],
  ["due-changed", "mudou o prazo"],
  ["amount-changed", "mudou o valor"],
  ["due-soon", "prazo chegando"],
];

type TaskTriggerFormProps = {
  node: FlowNodeOf<"task-trigger">;
  phrase: readonly PhrasePart[];
  tasks: ReadonlyArray<{ id: string; title: string }>;
  onChange: (node: FlowNodeOf<"task-trigger">) => void;
};

/** O Trigger de Tarefa: qual tarefa e o que acontece com ela. A frase se completa sozinha. */
export function TaskTriggerForm({ node, phrase, tasks, onChange }: TaskTriggerFormProps) {
  const { taskId, event, daysBefore } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"task-trigger">["settings"]>) =>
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
      <Field label="Tarefa">
        <Field.Select value={taskId ?? ""} onChange={(value) => change({ taskId: value || null })}>
          <option value="">Escolher…</option>
          {tasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.title}
            </option>
          ))}
        </Field.Select>
      </Field>
      <Field label="Quando">
        <Field.Select
          value={event ?? ""}
          onChange={(value) => change({ event: (value || null) as TaskTriggerEvent | null })}
        >
          <option value="">Escolher…</option>
          {EVENT_LABELS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Field.Select>
      </Field>
      {event === "due-soon" ? (
        <Field label="Avisar">
          <Field.Select
            value={String(daysBefore)}
            onChange={(value) => change({ daysBefore: Number(value) as typeof daysBefore })}
          >
            {DAYS_BEFORE_LABELS.map(([days, label]) => (
              <option key={days} value={days}>
                {label}, às 8:00
              </option>
            ))}
          </Field.Select>
        </Field>
      ) : null}
      <p className="small muted">Sai: título, valor, prazo, milestone, situação.</p>
    </>
  );
}
