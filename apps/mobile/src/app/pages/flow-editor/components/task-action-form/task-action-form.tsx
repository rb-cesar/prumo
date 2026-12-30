import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { FlowField, FlowNodeOf, TaskActionSettings, TaskOperation } from "trama-engine/editor";
import { EachFields, type ItemList } from "../each-fields";
import { OperationChoice } from "../operation-choice";
import { PluginForm } from "../plugin-form";
import { CreateTaskFields } from "./create-task-fields";
import { ExistingTaskFields } from "./existing-task-fields";

const OPERATIONS: ReadonlyArray<readonly [TaskOperation, string, string]> = [
  ["create", "Criar", "uma tarefa nova"],
  ["create-each", "Criar uma por item", "de uma lista"],
  ["complete", "Concluir", "marca como feita"],
  ["change-due-date", "Mudar o prazo", "escolhe o novo dia"],
  ["change-amount", "Mudar o valor", "escolhe o novo valor"],
];

type TaskActionFormProps = {
  node: FlowNodeOf<"task-action">;
  tasks: ReadonlyArray<{ id: string; title: string }>;
  milestones: readonly Milestone[];
  incoming: readonly FlowField[];
  lists: readonly ItemList[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"task-action">) => void;
};

/** Trocar de lista recomeça os campos; uma coluna de texto já vira o título. */
function startingFrom(columns: readonly FlowField[]): Partial<TaskActionSettings> {
  const texts = columns.filter((column) => column.kind === "text");
  const title = texts.find((column) => column.name.toLowerCase() === "titulo") ?? texts[0];
  return {
    title: title === undefined ? null : { from: "field", name: title.name },
    dueDate: null,
    amount: null,
  };
}

/** A Action de Tarefa: primeiro o que fazer, depois os campos daquela ação. */
export function TaskActionForm(props: TaskActionFormProps) {
  const { node, tasks, milestones, incoming, lists, isNew, onChange } = props;
  const { operation, list, mode } = node.settings;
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
        onSwap={() => change({ operation: null, value: null, list: null })}
      />
      {operation === "create" ? (
        <CreateTaskFields settings={node.settings} milestones={milestones} onChange={change} />
      ) : operation === "create-each" ? (
        <EachFields
          list={list}
          mode={mode}
          lists={lists}
          incoming={incoming}
          explanations={{
            once: "Prepara a lista toda e grava as tarefas juntas: entram todas ou nenhuma.",
            each: "Cria uma de cada vez: se um item falhar, os outros continuam.",
          }}
          onList={(name, columns) => change({ list: name, ...startingFrom(columns) })}
          onMode={(next) => change({ mode: next })}
        >
          {(columns) => (
            <PluginForm plugin="task" incoming={columns} showsMissing={!isNew}>
              <CreateTaskFields
                settings={node.settings}
                milestones={milestones}
                onChange={change}
              />
            </PluginForm>
          )}
        </EachFields>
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
