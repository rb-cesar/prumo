import type { TaskPriority } from "@prumo/shared/schemas/task.schema";
import { Field } from "@/app/components/molecules/field";
import { RemoveButton } from "@/app/components/molecules/remove-button";
import { Segmented } from "@/app/components/molecules/segmented";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { PRIORITY_OPTIONS } from "@/app/shared/task-priority";
import type { TaskFormFields } from "./task-form";
import { type TaskFormSheetProps, useTaskFormSheet } from "./use-task-form-sheet";

const MONEY_OPTIONS: Array<{ value: TaskFormFields["moneyKind"]; label: string }> = [
  { value: "none", label: "Sem valor" },
  { value: "expense", label: "Despesa" },
  { value: "income", label: "Receita" },
];

/** Criar ou editar uma tarefa. O valor é opcional: nem toda tarefa tem receita ou despesa. */
export function TaskFormSheet(props: TaskFormSheetProps) {
  const { view, actions } = useTaskFormSheet(props);
  const { fields } = view;

  return (
    <BottomSheet title={view.title} onClose={props.onClose}>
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
        <Field label="Milestone">
          <Field.Select
            value={fields.milestoneId}
            onChange={(milestoneId) => actions.change({ milestoneId })}
          >
            <option value="">Nenhum</option>
            {view.milestoneOptions.map((milestone) => (
              <option key={milestone.id} value={milestone.id}>
                {milestone.title}
              </option>
            ))}
          </Field.Select>
        </Field>
      </Field.Row>

      <Segmented
        kind="choice"
        label="Valor da tarefa"
        options={MONEY_OPTIONS}
        value={fields.moneyKind}
        onChange={(moneyKind) => actions.change({ moneyKind })}
      />
      {fields.moneyKind === "none" ? null : (
        <Field.Row>
          <Field label="Valor">
            <Field.Money
              value={fields.amountText}
              onChange={(amountText) => actions.change({ amountText })}
            />
          </Field>
          {fields.moneyKind === "expense" ? (
            <Field label="Envelope">
              <Field.Select
                value={fields.envelopeId}
                onChange={(envelopeId) => actions.change({ envelopeId })}
              >
                <option value="">Sem envelope</option>
                {view.envelopeOptions.map((envelope) => (
                  <option key={envelope.id} value={envelope.id}>
                    {envelope.name}
                  </option>
                ))}
              </Field.Select>
            </Field>
          ) : null}
        </Field.Row>
      )}

      {view.canChooseClosed ? (
        <label className="check-line">
          <input
            type="checkbox"
            checked={fields.isClosed}
            onChange={(event) => actions.change({ isClosed: event.target.checked })}
          />
          {view.closedLabel}
        </label>
      ) : null}
      {fields.isClosed ? (
        <Field label="Em que dia?">
          <Field.Input
            type="date"
            max={view.today}
            value={fields.closedDate}
            onChange={(closedDate) => actions.change({ closedDate })}
          />
        </Field>
      ) : null}

      <BottomSheet.Error text={view.errorText} />
      <BottomSheet.Submit label={view.submitLabel} onClick={() => void actions.submit()} />
      {view.canRemove ? (
        <RemoveButton
          label="Excluir tarefa"
          confirmLabel="Toque de novo para excluir"
          onConfirm={() => void actions.remove()}
        />
      ) : null}
    </BottomSheet>
  );
}
