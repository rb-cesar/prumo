import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { FlowField, FlowNodeOf, TaskActionSettings, TaskOperation } from "trama-engine/editor";
import { OperationChoice } from "../operation-choice";
import { PluginForm } from "../plugin-form";
import { CreateTaskFields } from "./create-task-fields";
import { ExistingTaskFields } from "./existing-task-fields";

const OPERATIONS: ReadonlyArray<readonly [TaskOperation, string, string]> = [
  ["create", "Criar", "uma tarefa nova"],
  ["complete", "Concluir", "marca como feita"],
  ["change-due-date", "Mudar o prazo", "escolhe o novo dia"],
  ["change-amount", "Mudar o valor", "escolhe o novo valor"],
];

type TaskActionFormProps = {
  node: FlowNodeOf<"task-action">;
  tasks: ReadonlyArray<{ id: string; title: string }>;
  milestones: readonly Milestone[];
  incoming: readonly FlowField[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"task-action">) => void;
};

/** A Action de Tarefa: primeiro o que fazer, depois os campos daquela ação. */
export function TaskActionForm(props: TaskActionFormProps) {
  const { node, tasks, milestones, incoming, isNew, onChange } = props;
  const { operation } = node.settings;
  const change = (settings: Partial<TaskActionSettings>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  if (operation === null) {
    /** O título que chega já vem ligado. */
    const hasTitle = incoming.some((field) => field.name === "titulo" && field.kind === "text");
    return (
      <OperationChoice
        question="O que fazer?"
        operations={OPERATIONS}
        onPick={(choice) =>
          change({
            operation: choice,
            title:
              choice === "create" && hasTitle
                ? (node.settings.title ?? { from: "field", name: "titulo" })
                : node.settings.title,
          })
        }
      />
    );
  }

  return (
    <PluginForm plugin="task" incoming={incoming} showsMissing={!isNew}>
      <PluginForm.Operation
        title={OPERATIONS.find(([value]) => value === operation)?.[1] ?? ""}
        onSwap={() => change({ operation: null, value: null })}
      />
      {operation === "create" ? (
        <CreateTaskFields settings={node.settings} milestones={milestones} onChange={change} />
      ) : (
        <ExistingTaskFields
          settings={node.settings}
          operation={operation}
          tasks={tasks}
          onChange={change}
        />
      )}
    </PluginForm>
  );
}
