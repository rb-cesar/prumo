/** Lançamento (doc/business-rules/finances.md, BR-F03). */

import { z } from "zod";
import { isoDateSchema, positiveCentsSchema, requiredTextSchema } from "./_schema.base.ts";

/** Por que um pedido sobre lançamentos é recusado: a tela traduz o motivo em texto. */
export type TransactionRefusal =
  | "invalid-id"
  | "invalid-kind"
  | "description-required"
  | "invalid-amount"
  | "expense-needs-envelope"
  | "envelope-not-found"
  | "transaction-not-found";

export const transactionSchema = z.object({
  id: z.uuid("invalid-id"),
  /** Gasto, entrada ou aporte (dinheiro guardado numa meta). */
  kind: z.enum(["expense", "income", "saving"]),
  description: requiredTextSchema("description-required"),
  amountInCents: positiveCentsSchema("invalid-amount"),
  /** Dia do lançamento, `AAAA-MM-DD`. */
  date: isoDateSchema("invalid-date"),
  /** Todo gasto tem envelope, e só gasto tem envelope. */
  envelopeId: z.string().nullable(),
  /** Só o aporte tem meta; continua preenchido se ela for excluída (BR-M07). */
  goalId: z.uuid("invalid-id").nullable(),
  /** A tarefa que o gerou ao ser concluída; `null` se foi lançado à mão. */
  taskId: z.uuid("invalid-id").nullable(),
});

export type Transaction = z.infer<typeof transactionSchema>;
export type TransactionKind = Transaction["kind"];

// ------------------------------------------------------------ pedidos

const requestFieldsSchema = transactionSchema.pick({
  id: true,
  description: true,
  amountInCents: true,
});

/** Um gasto ou uma entrada. A data não vem no pedido: é sempre hoje, e quem diz é a API (BR-F03). */
export const createTransactionRequestSchema = z.discriminatedUnion(
  "kind",
  [
    requestFieldsSchema.extend({
      kind: z.literal("expense"),
      envelopeId: z.string("expense-needs-envelope").min(1, "expense-needs-envelope"),
    }),
    requestFieldsSchema.extend({ kind: z.literal("income") }),
  ],
  "invalid-kind",
);

/** O lançamento no endereço: um id malformado é de um lançamento que não existe. */
export const transactionAddressSchema = z.object({
  transactionId: z.uuid("transaction-not-found"),
});

export type CreateTransactionRequest = z.infer<typeof createTransactionRequestSchema>;
