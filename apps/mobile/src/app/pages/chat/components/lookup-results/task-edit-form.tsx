import type { ListedTask, TaskPriority } from "@prumo/shared/schemas/task.schema";
import { useState } from "react";
import { Field } from "@/app/components/molecules/field";
import { useTaskFormSheet } from "@/app/components/organisms/task-form-sheet/use-task-form-sheet";
import { PRIORITY_OPTIONS } from "@/app/shared/task-priority";
import { useTaskQueries } from "@/queries/task.queries";

type TaskEditFormProps = { task: ListedTask; onSaved: () => void; onCancel: () => void };

/** A edição dentro do cartão, com as mesmas regras da folha de tarefa. */
export function TaskEditForm({ task, onSaved, onCancel }: TaskEditFormProps) {
  const tasks = useTaskQueries();
  const wasDone = task.status === "closed";
  const [isDone, setIsDone] = useState(wasDone);
  const { view, actions } = useTaskFormSheet({
    task,
    // Só é chamado quando os campos foram salvos.
    onClose() {
      if (isDone !== wasDone) void (isDone ? tasks.close(task.id) : tasks.reopen(task.id));
      onSaved();
    },
  });
  const { fields } = view;

  return (
    <div className="stack">
      <Field label="O que precisa ser feito?">
        <Field.Input
          type="text"
          value={fields.title}
          onChange={(title) => actions.change({ title })}
        />
      </Field>
      <Field.Row>
        <Field label="Prazo">
          <Field.Input
            type="date"
            value={fields.dueDate}
            onChange={(dueDate) => actions.change({ dueDate })}
          />
        </Field>
        <Field label="Horário">
          <Field.Input
            type="time"
            disabled={fields.dueDate === ""}
            value={fields.dueDate === "" ? "" : fields.dueTime}
            onChange={(dueTime) => actions.change({ dueTime })}
          />
        </Field>
      </Field.Row>
      <Field.Row>
        <Field label="Prioridade">
          <Field.Select
            value={fields.priority}
            onChange={(priority) => actions.change({ priority: priority as TaskPriority })}
          >
            {PRIORITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Field.Select>
        </Field>
        {fields.moneyKind === "none" ? null : (
          <Field label="Valor">
            <Field.Money
              value={fields.amountText}
              onChange={(amountText) => actions.change({ amountText })}
            />
          </Field>
        )}
      </Field.Row>
      <div className="chip-row">
        <button
          className="filter-chip chat-envelope"
          type="button"
          aria-pressed={isDone}
          onClick={() => setIsDone(!isDone)}
        >
          Já feita
        </button>
      </div>
      {view.errorText === null ? null : (
        <p className="chat-alert" data-tone="neg" role="alert">
          {view.errorText}
        </p>
      )}
      <div className="chat-card-actions">
        <button className="btn btn-secondary" type="button" onClick={onCancel}>
          Cancelar
        </button>
        <button className="btn btn-primary" type="button" onClick={() => void actions.submit()}>
          Salvar
        </button>
      </div>
    </div>
  );
}
