/** Tarefa (doc/business-rules/tasks.md, BR-T01 a BR-T10). */

import {
  cycleStartSchema,
  isoDateSchema,
  positiveCentsSchema,
  requiredTextSchema,
  timeOfDaySchema,
} from "@prumo/shared/schemas/_schema.base";
import { z } from "zod";

const taskStageSchema = z.enum(["todo", "doing", "done"]);
const taskPrioritySchema = z.enum(["high", "medium", "low"]);
const moneyDirectionSchema = z.enum(["expense", "income"]);

const taskMoneySchema = z.object({
  amountInCents: positiveCentsSchema("invalid-amount"),
  direction: moneyDirectionSchema,
  /** Só para valor a pagar. */
  envelopeId: z.string().nullable(),
});

const fieldsSchema = z.object({
  id: z.string(),
  title: requiredTextSchema("title-required"),
  stage: taskStageSchema,
  priority: taskPrioritySchema,
  dueDate: isoDateSchema("invalid-date").nullable(),
  /** O horário do dia, `HH:MM` em 24 horas. Só existe junto de um prazo. */
  dueTime: timeOfDaySchema("invalid-time").nullable(),
  /** Início (domingo) do ciclo em que está; `null` é o backlog. */
  cycleStart: cycleStartSchema.nullable(),
  money: taskMoneySchema.nullable(),
  doneDate: isoDateSchema("invalid-date").nullable(),
});

/** O que liga o horário ao prazo, o envelope ao gasto, e a etapa ao ciclo e à data de conclusão. */
function checkTaskRules(task: z.output<typeof fieldsSchema>, context: z.RefinementCtx): void {
  const refuse = (reason: TaskRefusal) => context.addIssue({ code: "custom", message: reason });
  if (task.dueTime !== null && task.dueDate === null) refuse("time-needs-due-date");
  if (task.money?.direction === "income" && task.money.envelopeId !== null) {
    refuse("envelope-only-for-expense");
  }
  if (task.stage === "doing" && task.cycleStart === null) refuse("doing-only-in-cycle");
  if ((task.stage === "done") !== (task.doneDate !== null)) refuse("done-date-mismatch");
}

/** O que vale para uma tarefa olhando só para ela, na entrada e na leitura do banco. */
export const taskSchema = fieldsSchema.superRefine(checkTaskRules);

/**
 * Para criar uma tarefa. BR-T01: título obrigatório; sem dizer outra coisa, nasce em A fazer, com
 * prioridade média, no backlog.
 */
export const newTaskSchema = fieldsSchema
  .extend({
    stage: taskStageSchema.default("todo"),
    priority: taskPrioritySchema.default("medium"),
    dueDate: fieldsSchema.shape.dueDate.default(null),
    dueTime: fieldsSchema.shape.dueTime.default(null),
    cycleStart: fieldsSchema.shape.cycleStart.default(null),
    money: fieldsSchema.shape.money.default(null),
    doneDate: fieldsSchema.shape.doneDate.default(null),
  })
  .superRefine(checkTaskRules);

export type Task = Readonly<z.output<typeof taskSchema>>;
export type NewTaskInput = z.input<typeof newTaskSchema>;
export type TaskStage = Task["stage"];
export type TaskPriority = Task["priority"];
export type TaskMoney = z.output<typeof taskMoneySchema>;
export type MoneyDirection = TaskMoney["direction"];

/** Onde a tarefa fica: no ciclo de hoje ou no backlog. */
export type TaskScope = "cycle" | "backlog";

/** Por que um pedido sobre tarefas é recusado: a tela traduz o motivo em texto. */
export type TaskRefusal =
  | "title-required"
  | "invalid-date"
  | "invalid-time"
  | "time-needs-due-date"
  | "invalid-amount"
  | "envelope-only-for-expense"
  | "doing-only-in-cycle"
  | "done-date-mismatch"
  | "done-task-stays-in-cycle"
  | "cycle-must-start-on-sunday"
  | "task-not-found";

/** A linha do banco como entrada não confiável: confere o formato e depois a tarefa. */
export const taskRowSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    stage: taskStageSchema,
    priority: taskPrioritySchema,
    due_date: z.string().nullable(),
    due_time: z.string().nullable(),
    cycle_start: z.string().nullable(),
    amount_in_cents: z.number().int().nullable(),
    money_direction: moneyDirectionSchema.nullable(),
    envelope_id: z.string().nullable(),
    done_date: z.string().nullable(),
  })
  .transform((row) => {
    if (row.amount_in_cents !== null && row.money_direction === null) {
      throw new Error(`A tarefa ${row.id} tem valor sem sentido (a pagar ou a receber).`);
    }
    return {
      id: row.id,
      title: row.title,
      stage: row.stage,
      priority: row.priority,
      dueDate: row.due_date,
      dueTime: row.due_time,
      cycleStart: row.cycle_start,
      money:
        row.amount_in_cents !== null && row.money_direction !== null
          ? {
              amountInCents: row.amount_in_cents,
              direction: row.money_direction,
              envelopeId: row.envelope_id,
            }
          : null,
      doneDate: row.done_date,
    };
  })
  .pipe(taskSchema);
