import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { TaskActionSettings, TaskOperation } from "trama-engine/editor";
import { localToday } from "@/helpers/local-today";
import { PluginForm } from "../plugin-form";

/** O valor que "a que chegou pelo fluxo" tem na lista de tarefas. */
const FROM_FLOW = "flow";

const moneyText = (value: string | number) =>
  Money.ofCents(Math.round(Number(value) * 100)).format();

const dayText = (value: string | number) => describeDay(String(value), localToday()).toLowerCase();

type ExistingTaskFieldsProps = {
  settings: TaskActionSettings;
  operation: Exclude<TaskOperation, "create">;
  tasks: ReadonlyArray<{ id: string; title: string }>;
  onChange: (settings: Partial<TaskActionSettings>) => void;
};

/** Concluir ou mudar: em qual tarefa e, se for o caso, o valor novo. */
export function ExistingTaskFields(props: ExistingTaskFieldsProps) {
  const { settings, operation, tasks, onChange } = props;
  const { value } = settings;
  // O alvo tirado de um campo só existe no app novo.
  const target = settings.target.from === "field" ? { from: "flow" as const } : settings.target;
  const chosen =
    target.from === "flow" ? "que chegou" : tasks.find((task) => task.id === target.taskId)?.title;
  const taskName =
    target.from === "flow" ? "a tarefa que chegou" : `a tarefa ${chosen ? `“${chosen}”` : "…"}`;

  return (
    <>
      <PluginForm.Select
        label="Tarefa"
        value={target.from === "flow" ? FROM_FLOW : target.taskId}
        isRequired
        options={[
          [FROM_FLOW, "A que chegou pelo fluxo"],
          ...tasks.map((task) => [task.id, task.title] as const),
        ]}
        onChange={(choice) =>
          onChange({
            target: choice === FROM_FLOW ? { from: "flow" } : { from: "task", taskId: choice },
          })
        }
      />
      {operation === "complete" ? null : (
        <PluginForm.Value
          label={operation === "change-due-date" ? "Prazo" : "Novo valor, em reais"}
          kind={operation === "change-due-date" ? "date" : "number"}
          value={value}
          isRequired
          onChange={(next) => onChange({ value: next })}
        />
      )}
      <PluginForm.Preview>
        {operation === "complete" ? (
          `Concluir ${taskName}.`
        ) : (
          <>
            Mudar {operation === "change-due-date" ? "o prazo" : "o valor"} d{taskName} para{" "}
            <PluginForm.PreviewValue
              value={value}
              format={operation === "change-due-date" ? dayText : moneyText}
            />
            .
          </>
        )}
      </PluginForm.Preview>
    </>
  );
}
