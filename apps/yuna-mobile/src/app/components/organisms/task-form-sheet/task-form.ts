import { Money } from "@prumo/shared/helpers/money";
import type {
  CreateTaskRequest,
  MoneyDirection,
  Task,
  TaskPriority,
} from "@prumo/shared/schemas/task.schema";

/** Os campos como estão na tela: texto, com vazio querendo dizer "não informado". */
export type TaskFormFields = {
  title: string;
  dueDate: string;
  dueTime: string;
  priority: TaskPriority;
  milestoneId: string;
  moneyKind: "none" | MoneyDirection;
  amountText: string;
  /** Não há tela de envelope aqui: o que a tarefa já tem é mantido. */
  envelopeId: string | null;
};

export function emptyFields(): TaskFormFields {
  return {
    title: "",
    dueDate: "",
    dueTime: "",
    priority: "medium",
    milestoneId: "",
    moneyKind: "none",
    amountText: "",
    envelopeId: null,
  };
}

export function fieldsOf(task: Task): TaskFormFields {
  const { money } = task;
  return {
    title: task.title,
    dueDate: task.dueDate ?? "",
    dueTime: task.dueTime ?? "",
    priority: task.priority,
    milestoneId: task.milestoneId ?? "",
    moneyKind: money?.direction ?? "none",
    amountText: money === null ? "" : (money.amountInCents / 100).toFixed(2).replace(".", ","),
    envelopeId: money?.envelopeId ?? null,
  };
}

const orNull = (text: string) => (text === "" ? null : text);

/** O pedido que os campos fazem. O valor que não é número vira zero, que o schema recusa. */
export function requestOf(fields: TaskFormFields): Omit<CreateTaskRequest, "id" | "closedDate"> {
  const { moneyKind } = fields;
  return {
    title: fields.title,
    priority: fields.priority,
    dueDate: orNull(fields.dueDate),
    dueTime: fields.dueDate === "" ? null : orNull(fields.dueTime),
    milestoneId: orNull(fields.milestoneId),
    money:
      moneyKind === "none"
        ? null
        : {
            amountInCents: Money.parse(fields.amountText)?.cents ?? 0,
            direction: moneyKind,
            envelopeId: moneyKind === "expense" ? fields.envelopeId : null,
          },
  };
}
