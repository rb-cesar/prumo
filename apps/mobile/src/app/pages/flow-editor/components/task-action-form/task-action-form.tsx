import type { FlowField, FlowNodeOf, TaskOperation } from "trama-engine/editor";
import { VALUE_KIND_BY_OPERATION } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import { ValueField } from "../value-field";

const OPERATIONS: ReadonlyArray<readonly [TaskOperation, string, string]> = [
  ["complete", "Concluir", "marca como feita"],
  ["change-due-date", "Mudar o prazo", "escolhe o novo dia"],
  ["change-amount", "Mudar o valor", "escolhe o novo valor"],
];

/** O valor que "a que chegou pelo fluxo" tem na lista de tarefas. */
const FROM_FLOW = "flow";

type TaskActionFormProps = {
  node: FlowNodeOf<"task-action">;
  tasks: ReadonlyArray<{ id: string; title: string }>;
  incoming: readonly FlowField[];
  onChange: (node: FlowNodeOf<"task-action">) => void;
};

/** A Action de Tarefa: primeiro o que fazer, depois em qual tarefa e com que valor. */
export function TaskActionForm({ node, tasks, incoming, onChange }: TaskActionFormProps) {
  const { operation, target, value } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"task-action">["settings"]>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  if (operation === null) {
    return (
      <div className="palette">
        <p className="small muted">O que fazer com a tarefa?</p>
        {OPERATIONS.map(([choice, title, description]) => (
          <button
            key={choice}
            className="palette-block"
            type="button"
            onClick={() => change({ operation: choice })}
          >
            <span>
              <strong className="block">{title}</strong>
              <span className="tiny">{description}</span>
            </span>
          </button>
        ))}
      </div>
    );
  }

  const kind = VALUE_KIND_BY_OPERATION[operation];
  return (
    <>
      <Field label="Tarefa">
        <Field.Select
          value={target.from === "flow" ? FROM_FLOW : (target.taskId ?? "")}
          onChange={(choice) =>
            change({
              target:
                choice === FROM_FLOW ? { from: "flow" } : { from: "task", taskId: choice || null },
            })
          }
        >
          <option value="">Escolher…</option>
          <option value={FROM_FLOW}>A que chegou pelo fluxo</option>
          {tasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.title}
            </option>
          ))}
        </Field.Select>
      </Field>
      {kind === null ? null : (
        <ValueField
          label={kind === "date" ? "Prazo" : "Valor"}
          fixedLabel={kind === "date" ? "Dia" : "Novo valor, em reais"}
          kind={kind}
          value={value}
          incoming={incoming}
          onChange={(next) => change({ value: next })}
        />
      )}
    </>
  );
}
