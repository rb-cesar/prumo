/** Tarefa (doc/business-rules/tasks.md, BR-T01 a BR-T10). */

import { z } from "zod";
import {
  cycleStartSchema,
  isoDateSchema,
  positiveCentsSchema,
  requiredTextSchema,
  timeOfDaySchema,
} from "./_schema.base.ts";
import { envelopeStatusSchema } from "./finance.schema.ts";

/** Por que um pedido sobre tarefas é recusado: a tela traduz o motivo em texto. */
export type TaskRefusal =
  | "invalid-id"
  | "title-required"
  | "invalid-stage"
  | "invalid-priority"
  | "invalid-placement"
  | "invalid-date"
  | "invalid-time"
  | "time-needs-due-date"
  | "invalid-amount"
  | "invalid-direction"
  | "envelope-only-for-expense"
  | "envelope-not-found"
  | "expense-needs-envelope"
  | "doing-only-in-cycle"
  | "done-date-mismatch"
  | "done-task-stays-in-cycle"
  | "cycle-must-start-on-sunday"
  | "task-not-found";

const taskStageSchema = z.enum(["todo", "doing", "done"], "invalid-stage");
const taskPrioritySchema = z.enum(["high", "medium", "low"], "invalid-priority");
const moneyDirectionSchema = z.enum(["expense", "income"], "invalid-direction");

const taskMoneySchema = z.object({
  amountInCents: positiveCentsSchema("invalid-amount"),
  direction: moneyDirectionSchema,
  /** Só para valor a pagar. */
  envelopeId: z.string().nullable(),
});

const fieldsSchema = z.object({
  id: z.uuid("invalid-id"),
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

type DueAndMoney = Pick<z.output<typeof fieldsSchema>, "dueDate" | "dueTime" | "money">;

/** O horário pede um prazo, e só o gasto tem envelope. */
function checkDueAndMoney({ dueDate, dueTime, money }: DueAndMoney, context: z.RefinementCtx) {
  const refuse = (reason: TaskRefusal) => context.addIssue({ code: "custom", message: reason });
  if (dueTime !== null && dueDate === null) refuse("time-needs-due-date");
  if (money?.direction === "income" && money.envelopeId !== null) {
    refuse("envelope-only-for-expense");
  }
}

/** O que vale para uma tarefa olhando só para ela. */
export const taskSchema = fieldsSchema.superRefine((task, context) => {
  checkDueAndMoney(task, context);
  const refuse = (reason: TaskRefusal) => context.addIssue({ code: "custom", message: reason });
  if (task.stage === "doing" && task.cycleStart === null) refuse("doing-only-in-cycle");
  if ((task.stage === "done") !== (task.doneDate !== null)) refuse("done-date-mismatch");
});

export type Task = z.infer<typeof taskSchema>;
export type TaskStage = Task["stage"];
export type TaskPriority = Task["priority"];
export type TaskMoney = z.infer<typeof taskMoneySchema>;

// ------------------------------------------------------------ pedidos

const placementSchema = z.enum(["cycle", "backlog"], "invalid-placement");

/**
 * Uma tarefa nova. A etapa, o ciclo e o dia da conclusão não vêm no pedido: quem sabe que dia é hoje
 * é a API. `done` é "já fiz": nasce concluída, no ciclo atual, seja qual for o `placement`.
 */
export const createTaskRequestSchema = fieldsSchema
  .pick({ id: true, title: true })
  .extend({
    priority: taskPrioritySchema.default("medium"),
    dueDate: fieldsSchema.shape.dueDate.default(null),
    dueTime: fieldsSchema.shape.dueTime.default(null),
    money: fieldsSchema.shape.money.default(null),
    placement: placementSchema,
    done: z.boolean().default(false),
  })
  .superRefine(checkDueAndMoney);

export const taskPlacementRequestSchema = z.object({ placement: placementSchema });

/** `posting` nulo: só muda a etapa. O id do lançamento vem do aparelho, como no gasto. */
export const taskStageRequestSchema = z.object({
  stage: taskStageSchema,
  posting: z
    .object({ transactionId: z.uuid("invalid-id"), envelopeId: z.string().nullable() })
    .nullable()
    .default(null),
});

/** A tarefa no endereço: um id malformado é de uma tarefa que não existe. */
export const taskAddressSchema = z.object({ taskId: z.uuid("task-not-found") });

export type TaskPlacement = z.infer<typeof placementSchema>;
export type CreateTaskRequest = z.infer<typeof createTaskRequestSchema>;
export type TaskStageRequest = z.infer<typeof taskStageRequestSchema>;

// ------------------------------------------------------------ respostas

const listedTaskSchema = fieldsSchema.extend({
  /** Dias de atraso; `null` se não está atrasada. */
  overdueDays: z.number().int().nullable(),
  /** O ciclo em que está, como se escreve ("8 a 14 nov"); `null` no backlog. */
  cycleLabel: z.string().nullable(),
});

export const taskBoardResponseSchema = z.object({
  today: z.string(),
  /** O ciclo de hoje e o andamento dele. */
  cycle: z.object({
    start: z.string(),
    end: z.string(),
    label: z.string(),
    plannedCount: z.number().int(),
    doneCount: z.number().int(),
    doneRatio: z.number(),
    /** Zero no último dia. */
    daysLeft: z.number().int(),
  }),
  /** Todas, na ordem da lista (BR-T05). O app separa por ciclo, etapa e filtro. */
  tasks: z.array(listedTaskSchema),
  /** O que pede atenção hoje e o que vence na semana, pelos ids, por prazo. */
  agenda: z.object({
    focusTaskIds: z.array(z.string()),
    upcomingTaskIds: z.array(z.string()),
    amountDueSoonInCents: z.number().int(),
  }),
});

/** A pergunta de "lançar no financeiro?" ao concluir; `completion` nulo: não há o que perguntar. */
export const taskCompletionResponseSchema = z.object({
  completion: z
    .object({
      taskId: z.string(),
      title: z.string(),
      direction: moneyDirectionSchema,
      amountInCents: z.number().int(),
      /** O envelope que a tarefa já tem; `null` se a pessoa precisa escolher. */
      envelopeIdFromTask: z.string().nullable(),
      /** Na entrada: o saldo em conta antes e depois. */
      balance: z
        .object({ nowInCents: z.number().int(), afterInCents: z.number().int() })
        .nullable(),
      /** No gasto: como cada envelope possível ficaria no mês. */
      envelopes: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          budgetInCents: z.number().int(),
          spentAfterInCents: z.number().int(),
          status: envelopeStatusSchema,
        }),
      ),
    })
    .nullable(),
});

export type ListedTask = z.infer<typeof listedTaskSchema>;
export type TaskBoardResponse = z.infer<typeof taskBoardResponseSchema>;
export type TaskCompletionResponse = z.infer<typeof taskCompletionResponseSchema>;
export type TaskCompletion = NonNullable<TaskCompletionResponse["completion"]>;
