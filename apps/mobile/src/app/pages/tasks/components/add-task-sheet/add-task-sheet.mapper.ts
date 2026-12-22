import { Money } from "@prumo/shared/helpers/money";
import type { CreateTaskRequest, TaskPlacement } from "@prumo/shared/schemas/task.schema";

/** O que a pessoa preenche ao adicionar uma tarefa. */
export type NewTaskForm = {
  title: string;
  dueDate: string;
  /** O horário do dia, `HH:MM`; vazio se não há. */
  dueTime: string;
  priority: CreateTaskRequest["priority"];
  placement: TaskPlacement;
  amountText: string;
  direction: "expense" | "income";
};

/** Um valor que não se lê vira `NaN`, e o schema o recusa. */
function toMoney({ amountText, direction }: NewTaskForm): CreateTaskRequest["money"] {
  if (amountText.trim() === "") return null;
  const amountInCents = Money.parse(amountText)?.cents ?? Number.NaN;
  return { amountInCents, direction, envelopeId: null };
}

function toRequest(taskId: string, form: NewTaskForm): CreateTaskRequest {
  return {
    id: taskId,
    title: form.title,
    priority: form.priority,
    dueDate: form.dueDate === "" ? null : form.dueDate,
    dueTime: form.dueTime === "" ? null : form.dueTime,
    placement: form.placement,
    money: toMoney(form),
    done: false,
  };
}

export const addTaskSheetMapper = { toRequest };
