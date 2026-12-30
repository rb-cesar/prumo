/**
 * Tarefa: uma issue, aberta ou fechada. Pode ter um valor: aberta, é a pagar ou a receber; fechada, é
 * pago ou recebido.
 */

import { z } from "zod";
import {
  isoDateSchema,
  positiveCentsSchema,
  requiredTextSchema,
  timeOfDaySchema,
} from "./_schema.base.ts";

export type TaskRefusal =
  | "invalid-id"
  | "title-required"
  | "invalid-status"
  | "invalid-priority"
  | "invalid-date"
  | "invalid-time"
  | "time-needs-due-date"
  | "calendar-needs-due-date"
  | "calendar-not-connected"
  | "invalid-amount"
  | "invalid-direction"
  | "envelope-only-for-expense"
  | "envelope-not-found"
  | "milestone-not-found"
  | "closed-date-mismatch"
  | "closed-date-in-future"
  | "task-not-found";

const taskStatusSchema = z.enum(["open", "closed"], "invalid-status");
const taskPrioritySchema = z.enum(["high", "medium", "low"], "invalid-priority");
export const moneyDirectionSchema = z.enum(["expense", "income"], "invalid-direction");

const taskMoneySchema = z.object({
  amountInCents: positiveCentsSchema("invalid-amount"),
  direction: moneyDirectionSchema,
  /** Só para despesa, e opcional. */
  envelopeId: z.string().nullable(),
});

const fieldsSchema = z.object({
  id: z.uuid("invalid-id"),
  title: requiredTextSchema("title-required"),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  dueDate: isoDateSchema("invalid-date").nullable(),
  /** O horário do dia, `HH:MM` em 24 horas. Só existe junto de um prazo. */
  dueTime: timeOfDaySchema("invalid-time").nullable(),
  /** `null`: tarefa solta, sem milestone. */
  milestoneId: z.uuid("milestone-not-found").nullable(),
  /** Opcional: nem toda tarefa tem receita ou despesa. */
  money: taskMoneySchema.nullable(),
  /** O dia em que foi fechada. Com valor, é o dia em que foi pago ou recebido. */
  closedDate: isoDateSchema("invalid-date").nullable(),
});

type DueAndMoney = Pick<z.output<typeof fieldsSchema>, "dueDate" | "dueTime" | "money">;

/** Horário exige prazo, e envelope só em despesa. */
function checkDueAndMoney({ dueDate, dueTime, money }: DueAndMoney, context: z.RefinementCtx) {
  const refuse = (reason: TaskRefusal) => context.addIssue({ code: "custom", message: reason });
  if (dueTime !== null && dueDate === null) refuse("time-needs-due-date");
  if (money?.direction === "income" && money.envelopeId !== null) {
    refuse("envelope-only-for-expense");
  }
}

/** Validações que dependem só da própria tarefa. */
export const taskSchema = fieldsSchema.superRefine((task, context) => {
  checkDueAndMoney(task, context);
  if ((task.status === "closed") !== (task.closedDate !== null)) {
    context.addIssue({ code: "custom", message: "closed-date-mismatch" satisfies TaskRefusal });
  }
});

export type Task = z.infer<typeof taskSchema>;
export type TaskStatus = Task["status"];
export type TaskPriority = Task["priority"];
export type TaskMoney = z.infer<typeof taskMoneySchema>;
export type MoneyDirection = TaskMoney["direction"];

/** Se a tarefa tem um evento na Google Agenda, que acompanha o título, o prazo e a hora dela. */
const inCalendarSchema = z.boolean().optional();

type WantedEvent = { inCalendar?: boolean | undefined; dueDate?: string | null | undefined };

function checkCalendar({ inCalendar, dueDate }: WantedEvent, context: z.RefinementCtx) {
  if (inCalendar && dueDate === null) {
    context.addIssue({ code: "custom", message: "calendar-needs-due-date" satisfies TaskRefusal });
  }
}

/** Só o título é obrigatório. Com `closedDate`, a tarefa já nasce fechada: um gasto já pago. */
export const createTaskRequestSchema = fieldsSchema
  .pick({ id: true, title: true })
  .extend({
    priority: taskPrioritySchema.default("medium"),
    dueDate: fieldsSchema.shape.dueDate.default(null),
    dueTime: fieldsSchema.shape.dueTime.default(null),
    milestoneId: fieldsSchema.shape.milestoneId.default(null),
    money: fieldsSchema.shape.money.default(null),
    closedDate: fieldsSchema.shape.closedDate.default(null),
    inCalendar: inCalendarSchema,
  })
  .superRefine(checkDueAndMoney)
  .superRefine(checkCalendar);

/** A tarefa que a Yuna pede para criar: o id quem dá é o servidor, e ela nasce aberta. */
export const newTaskSchema = fieldsSchema
  .pick({ title: true })
  .extend({
    priority: taskPrioritySchema.default("medium"),
    dueDate: fieldsSchema.shape.dueDate.default(null),
    dueTime: fieldsSchema.shape.dueTime.default(null),
    milestoneId: fieldsSchema.shape.milestoneId.default(null),
    money: taskMoneySchema
      .extend({ envelopeId: taskMoneySchema.shape.envelopeId.default(null) })
      .nullable()
      .default(null),
    inCalendar: inCalendarSchema,
  })
  .superRefine(checkDueAndMoney)
  .superRefine(checkCalendar);

/** O que não vier fica como está. */
export const editTaskRequestSchema = fieldsSchema
  .omit({ id: true, status: true })
  .partial()
  .extend({ inCalendar: inCalendarSchema });

export const taskStatusRequestSchema = z.object({ status: taskStatusSchema });

/** A tarefa no endereço: um id malformado é de uma tarefa que não existe. */
export const taskAddressSchema = z.object({ taskId: z.uuid("task-not-found") });

export type CreateTaskRequest = z.infer<typeof createTaskRequestSchema>;
export type EditTaskRequest = z.infer<typeof editTaskRequestSchema>;

const listedTaskSchema = fieldsSchema.extend({
  /** Dias de atraso; `null` se não está atrasada. */
  overdueDays: z.number().int().nullable(),
  /** Aberta, com prazo de hoje ou vencido. */
  isForToday: z.boolean(),
  /** Tem um evento na Google Agenda. */
  inCalendar: z.boolean(),
});

export const taskListResponseSchema = z.object({
  today: z.iso.date(),
  /** As abertas por prazo e prioridade; depois as fechadas, da mais recente para a mais antiga. */
  tasks: z.array(listedTaskSchema),
});

export type ListedTask = z.infer<typeof listedTaskSchema>;
export type TaskListResponse = z.infer<typeof taskListResponseSchema>;
