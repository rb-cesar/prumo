import { Money } from "@prumo/shared/helpers/money";
import type {
  CreateTaskRequest,
  MoneyDirection,
  Task,
  TaskPriority,
  TaskRefusal,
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
  envelopeId: string;
  isClosed: boolean;
  closedDate: string;
};

export function emptyFields(today: string): TaskFormFields {
  return {
    title: "",
    dueDate: "",
    dueTime: "",
    priority: "medium",
    milestoneId: "",
    moneyKind: "none",
    amountText: "",
    envelopeId: "",
    isClosed: false,
    closedDate: today,
  };
}

export function fieldsOf(task: Task, today: string): TaskFormFields {
  const { money } = task;
  return {
    title: task.title,
    dueDate: task.dueDate ?? "",
    dueTime: task.dueTime ?? "",
    priority: task.priority,
    milestoneId: task.milestoneId ?? "",
    moneyKind: money?.direction ?? "none",
    amountText: money === null ? "" : (money.amountInCents / 100).toFixed(2).replace(".", ","),
    envelopeId: money?.envelopeId ?? "",
    isClosed: task.status === "closed",
    closedDate: task.closedDate ?? today,
  };
}

const orNull = (text: string) => (text === "" ? null : text);

/** O pedido que os campos fazem. O valor que não é número vira zero, que o schema recusa. */
export function requestOf(fields: TaskFormFields): Omit<CreateTaskRequest, "id"> {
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
            envelopeId: moneyKind === "expense" ? orNull(fields.envelopeId) : null,
          },
    closedDate: fields.isClosed ? fields.closedDate : null,
  };
}

export const REFUSAL_TEXTS: Partial<Record<TaskRefusal, string>> = {
  "envelope-not-found": "Esse envelope não existe mais.",
  "milestone-not-found": "Esse milestone não existe mais.",
  "title-required": "Escreva o que precisa ser feito.",
  "invalid-date": "A data não parece certa.",
  "invalid-time": "O horário não parece certo.",
  "time-needs-due-date": "Escolha um prazo para usar o horário.",
  "invalid-amount": "O valor não parece certo. Use um formato como 45,90.",
  "envelope-only-for-expense": "Só despesa tem envelope.",
  "closed-date-mismatch": "Escolha o dia em que a tarefa foi fechada.",
  "closed-date-in-future": "O dia em que foi fechada não pode ser depois de hoje.",
  "task-not-found": "Esta tarefa não existe mais.",
};
