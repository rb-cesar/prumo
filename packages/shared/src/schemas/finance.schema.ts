/** Finanças: uma visão das tarefas que têm valor (doc/business-rules/finances.md). */

import { z } from "zod";
import { nonNegativeCentsSchema } from "./_schema.base.ts";
import { envelopeSchema } from "./envelope.schema.ts";
import { moneyDirectionSchema } from "./task.schema.ts";

export type OpeningBalanceRefusal = "invalid-amount";

/** O saldo inicial da conta (BR-F05): pode ser zero, nunca negativo. */
export const openingBalanceRequestSchema = z.object({
  amountInCents: nonNegativeCentsSchema("invalid-amount"),
});

export type OpeningBalanceRequest = z.infer<typeof openingBalanceRequestSchema>;

const envelopeStatusSchema = z.enum(["ok", "near-limit", "over-budget"]);

/** Um envelope no mês (BR-F04). */
const envelopeSummarySchema = envelopeSchema.extend({
  spentInCents: z.number().int(),
  /** Negativo quando estourou. */
  remainingInCents: z.number().int(),
  status: envelopeStatusSchema,
});

/** O orçamento do dia a dia num dado dia (BR-F06 a BR-F08). */
const everydayBudgetSchema = z.object({
  budgetInCents: z.number().int(),
  spentInCents: z.number().int(),
  /** Negativo quando o dia a dia já passou do orçamento. */
  remainingInCents: z.number().int(),
  /** Conta o dia de hoje. */
  daysLeftInMonth: z.number().int(),
  /** Falso quando o dia a dia já gastou tudo (restante zero ou negativo). */
  hasRoomToSpend: z.boolean(),
  /** Arredondado para baixo, em centavos; nunca negativo. */
  allowancePerDayInCents: z.number().int(),
});

/** O que foi pago ou recebido: uma tarefa fechada que tem valor. */
const ledgerEntrySchema = z.object({
  taskId: z.uuid(),
  title: z.string(),
  direction: moneyDirectionSchema,
  amountInCents: z.number().int(),
  /** O dia em que a tarefa foi fechada. */
  date: z.iso.date(),
  envelopeId: z.string().nullable(),
});

export const financeResponseSchema = z.object({
  /** O dia em que as contas foram feitas, `AAAA-MM-DD`. */
  today: z.iso.date(),
  /** Recebido e pago no mês de hoje. */
  incomeInCents: z.number().int(),
  expenseInCents: z.number().int(),
  /** BR-F05: sem saldo inicial, conta como se fosse zero. */
  accountBalanceInCents: z.number().int(),
  /** A pessoa ainda não informou o saldo inicial. */
  needsOpeningBalance: z.boolean(),
  envelopes: z.array(envelopeSummarySchema),
  /** Despesas do mês que não estão em envelope nenhum. */
  expenseWithoutEnvelopeInCents: z.number().int(),
  everyday: everydayBudgetSchema,
  /** BR-F09: do mais novo ao mais antigo. O filtro é no app. */
  entries: z.array(ledgerEntrySchema),
});

export type EnvelopeSummary = z.infer<typeof envelopeSummarySchema>;
export type EnvelopeStatus = EnvelopeSummary["status"];
export type EverydayBudget = z.infer<typeof everydayBudgetSchema>;
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>;
export type FinanceResponse = z.infer<typeof financeResponseSchema>;
