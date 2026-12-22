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
} from "./_schema.base";

const taskStatusSchema = z.enum(["open", "closed"]);
const taskPrioritySchema = z.enum(["high", "medium", "low"]);
const moneyDirectionSchema = z.enum(["expense", "income"]);

const taskMoneySchema = z.object({
  amountInCents: positiveCentsSchema("invalid-amount"),
  direction: moneyDirectionSchema,
  /** Só para despesa, e opcional. */
  envelopeId: z.string().nullable(),
});

const fieldsSchema = z.object({
  id: z.string(),
  title: requiredTextSchema("title-required"),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  dueDate: isoDateSchema("invalid-date").nullable(),
  /** O horário do dia, `HH:MM` em 24 horas. Só existe junto de um prazo. */
  dueTime: timeOfDaySchema("invalid-time").nullable(),
  /** `null`: tarefa solta, sem milestone. */
  milestoneId: z.string().nullable(),
  /** Opcional: nem toda tarefa tem receita ou despesa. */
  money: taskMoneySchema.nullable(),
  /** O dia em que foi fechada. Com valor, é o dia em que foi pago ou recebido. */
  closedDate: isoDateSchema("invalid-date").nullable(),
});

/** O que liga o horário ao prazo, o envelope à despesa e a situação à data de fechamento. */
function checkTaskRules(task: z.output<typeof fieldsSchema>, context: z.RefinementCtx): void {
  const refuse = (reason: TaskRefusal) => context.addIssue({ code: "custom", message: reason });
  if (task.dueTime !== null && task.dueDate === null) refuse("time-needs-due-date");
  if (task.money?.direction === "income" && task.money.envelopeId !== null) {
    refuse("envelope-only-for-expense");
  }
  if ((task.status === "closed") !== (task.closedDate !== null)) refuse("closed-date-mismatch");
}

/** O que vale para uma tarefa olhando só para ela, na entrada e na leitura do banco. */
export const taskSchema = fieldsSchema.superRefine(checkTaskRules);

/** Para criar uma tarefa: só o título é obrigatório; sem dizer outra coisa, nasce aberta e solta. */
export const newTaskSchema = fieldsSchema
  .extend({
    status: taskStatusSchema.default("open"),
    priority: taskPrioritySchema.default("medium"),
    dueDate: fieldsSchema.shape.dueDate.default(null),
    dueTime: fieldsSchema.shape.dueTime.default(null),
    milestoneId: fieldsSchema.shape.milestoneId.default(null),
    money: fieldsSchema.shape.money.default(null),
    closedDate: fieldsSchema.shape.closedDate.default(null),
  })
  .superRefine(checkTaskRules);

export type Task = Readonly<z.output<typeof taskSchema>>;
export type NewTaskInput = z.input<typeof newTaskSchema>;
export type TaskStatus = Task["status"];
export type TaskPriority = Task["priority"];
export type TaskMoney = z.output<typeof taskMoneySchema>;
export type MoneyDirection = TaskMoney["direction"];

/** Por que um pedido sobre tarefas é recusado: a tela traduz o motivo em texto. */
export type TaskRefusal =
  | "title-required"
  | "invalid-date"
  | "invalid-time"
  | "time-needs-due-date"
  | "invalid-amount"
  | "envelope-only-for-expense"
  | "closed-date-mismatch"
  | "closed-date-in-future"
  | "task-not-found";

/** A linha do banco como entrada não confiável: confere o formato e depois a tarefa. */
export const taskRowSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    status: taskStatusSchema,
    priority: taskPrioritySchema,
    due_date: z.string().nullable(),
    due_time: z.string().nullable(),
    milestone_id: z.string().nullable(),
    amount_in_cents: z.number().int().nullable(),
    money_direction: moneyDirectionSchema.nullable(),
    envelope_id: z.string().nullable(),
    closed_date: z.string().nullable(),
  })
  .transform((row) => ({
    id: row.id,
    title: row.title,
    status: row.status,
    priority: row.priority,
    dueDate: row.due_date,
    dueTime: row.due_time,
    milestoneId: row.milestone_id,
    money:
      row.amount_in_cents === null || row.money_direction === null
        ? null
        : {
            amountInCents: row.amount_in_cents,
            direction: row.money_direction,
            envelopeId: row.envelope_id,
          },
    closedDate: row.closed_date,
  }))
  .pipe(taskSchema);
