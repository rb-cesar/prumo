import type { FlowNodeOf, TaskTriggerEvent } from "trama-engine/editor";
import { DAYS_BEFORE_LABELS, type PhrasePart } from "@/app/shared/flow-block-phrase";
import { PluginForm } from "../plugin-form";
import { TriggerPhrase } from "../trigger-phrase";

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
  outgoing: readonly string[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"task-trigger">) => void;
};

/** O Trigger de Tarefa: qual tarefa e o que acontece com ela. A frase se completa sozinha. */
export function TaskTriggerForm(props: TaskTriggerFormProps) {
  const { node, phrase, tasks, outgoing, isNew, onChange } = props;
  const { taskId, event, daysBefore } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"task-trigger">["settings"]>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  return (
    <PluginForm plugin="task" showsMissing={!isNew}>
      <TriggerPhrase phrase={phrase} />
      <PluginForm.Select
        label="Tarefa"
        value={taskId}
        isRequired
        options={tasks.map((task) => [task.id, task.title] as const)}
        onChange={(value) => change({ taskId: value })}
      />
      <PluginForm.Select
        label="Quando"
        value={event}
        isRequired
        options={EVENT_LABELS}
        onChange={(value) => change({ event: value as TaskTriggerEvent | null })}
      />
      {event === "due-soon" ? (
        <PluginForm.Select
          label="Avisar"
          value={String(daysBefore)}
          options={DAYS_BEFORE_LABELS.map(([days, label]) => [String(days), `${label}, às 8:00`])}
          onChange={(value) => change({ daysBefore: Number(value ?? 1) as typeof daysBefore })}
        />
      ) : null}
      <PluginForm.Outputs names={outgoing} />
    </PluginForm>
  );
}
