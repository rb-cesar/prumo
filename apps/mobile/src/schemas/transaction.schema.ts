/** Lançamento (doc/business-rules/finances.md, BR-F03). */

import {
  isoDateSchema,
  positiveCentsSchema,
  requiredTextSchema,
} from "@prumo/shared/schemas/_schema.base";
import { z } from "zod";

/** Gasto, entrada, ou aporte (dinheiro guardado numa meta; só a tela de metas cria). */
const transactionKindSchema = z.enum(["expense", "income", "saving"]);

const fieldsSchema = z.object({
  id: z.string(),
  kind: transactionKindSchema,
  description: requiredTextSchema("description-required"),
  amountInCents: positiveCentsSchema("invalid-amount"),
  /** Dia do lançamento, `AAAA-MM-DD`. */
  date: isoDateSchema("invalid-date"),
  /** Só o gasto tem envelope. */
  envelopeId: z.string().nullable(),
  /** A tarefa que gerou este lançamento ao ser concluída; `null` se foi digitado à mão. */
  taskId: z.string().nullable(),
  /** Só o aporte tem meta (goals.md, BR-M03); continua preenchido se a meta for excluída. */
  goalId: z.string().nullable(),
});

/** O que liga o tipo do lançamento ao envelope e à meta. */
function checkKindRules(
  transaction: z.output<typeof fieldsSchema>,
  context: z.RefinementCtx,
): void {
  const refuse = (reason: TransactionRefusal) =>
    context.addIssue({ code: "custom", message: reason });
  const isExpense = transaction.kind === "expense";
  if (isExpense && transaction.envelopeId === null) refuse("expense-needs-envelope");
  if (!isExpense && transaction.envelopeId !== null) refuse("envelope-only-for-expense");
  if (transaction.kind !== "saving" && transaction.goalId !== null) refuse("goal-only-for-saving");
}

/** O que vale para um lançamento olhando só para ele, na entrada e na leitura do banco. */
export const transactionSchema = fieldsSchema.superRefine(checkKindRules);

/** Para criar um lançamento: envelope, tarefa e meta só quando houver. */
export const newTransactionSchema = fieldsSchema
  .extend({
    envelopeId: fieldsSchema.shape.envelopeId.default(null),
    taskId: fieldsSchema.shape.taskId.default(null),
    goalId: fieldsSchema.shape.goalId.default(null),
  })
  .superRefine(checkKindRules);

export type Transaction = Readonly<z.output<typeof transactionSchema>>;
export type TransactionKind = Transaction["kind"];
export type NewTransactionInput = z.input<typeof newTransactionSchema>;

/** Por que um pedido sobre lançamentos é recusado: a tela traduz o motivo em texto. */
export type TransactionRefusal =
  | "invalid-amount"
  | "invalid-date"
  | "description-required"
  | "expense-needs-envelope"
  | "envelope-only-for-expense"
  | "goal-only-for-saving"
  | "envelope-not-found";

/** A linha do banco como entrada não confiável: confere o formato e depois o lançamento. */
export const transactionRowSchema = z
  .object({
    id: z.string(),
    kind: transactionKindSchema,
    amount_in_cents: z.number().int(),
    date: z.string(),
    description: z.string(),
    envelope_id: z.string().nullable(),
    task_id: z.string().nullable(),
    goal_id: z.string().nullable(),
  })
  .transform((row) => ({
    id: row.id,
    kind: row.kind,
    amountInCents: row.amount_in_cents,
    date: row.date,
    description: row.description,
    envelopeId: row.envelope_id,
    taskId: row.task_id,
    goalId: row.goal_id,
  }))
  .pipe(transactionSchema);
