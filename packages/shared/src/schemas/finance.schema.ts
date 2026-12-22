/** As finanças de um dia (doc/business-rules/finances.md), com as contas já feitas pela API. */

import { z } from "zod";
import { nonNegativeCentsSchema } from "./_schema.base.ts";
import { envelopeSchema } from "./envelope.schema.ts";
import { transactionSchema } from "./transaction.schema.ts";

export type OpeningBalanceRefusal = "invalid-amount";

// ------------------------------------------------------------ pedidos

/** O saldo inicial da conta (BR-F05): pode ser zero, nunca negativo. */
export const openingBalanceRequestSchema = z.object({
  amountInCents: nonNegativeCentsSchema("invalid-amount"),
});

export type OpeningBalanceRequest = z.infer<typeof openingBalanceRequestSchema>;

// ------------------------------------------------------------ respostas

export const envelopeStatusSchema = z.enum(["ok", "near-limit", "over-budget"]);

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

/** O ritmo de gasto do dia a dia contra o ritmo do mês. */
const spendingPaceSchema = z.object({
  /** Quanto do orçamento já foi gasto; passa de 1 quando estoura. */
  spentRatio: z.number(),
  monthElapsedRatio: z.number(),
  /** O dia a dia está sendo gasto mais rápido do que o mês passa. */
  isAhead: z.boolean(),
});

/** O gasto do dia a dia no ciclo de hoje contra o plano semanal (BR-H07). */
const weekSpendingSchema = z.object({
  spentInCents: z.number().int(),
  planInCents: z.number().int(),
  /** De 0 a 1, para a barra. */
  fillRatio: z.number(),
  tone: z.enum(["ok", "near", "over"]),
});

export const financeResponseSchema = z.object({
  /** O dia em que as contas foram feitas, `AAAA-MM-DD`. */
  today: z.iso.date(),
  /** O que entrou, saiu e foi guardado no mês de hoje. */
  incomeInCents: z.number().int(),
  expenseInCents: z.number().int(),
  savedInCents: z.number().int(),
  /** BR-F05: sem saldo inicial, conta como se fosse zero. */
  accountBalanceInCents: z.number().int(),
  /** A pessoa ainda não informou o saldo inicial. */
  needsOpeningBalance: z.boolean(),
  envelopes: z.array(envelopeSummarySchema),
  everyday: everydayBudgetSchema,
  pace: spendingPaceSchema,
  week: weekSpendingSchema,
  /** BR-F09: todos, do mais novo para o mais antigo. Filtrar por envelope é com o app. */
  transactions: z.array(transactionSchema),
});

export type EnvelopeSummary = z.infer<typeof envelopeSummarySchema>;
export type EnvelopeStatus = EnvelopeSummary["status"];
export type EverydayBudget = z.infer<typeof everydayBudgetSchema>;
export type SpendingPace = z.infer<typeof spendingPaceSchema>;
export type WeekSpending = z.infer<typeof weekSpendingSchema>;
export type WeeklySpendingTone = WeekSpending["tone"];
export type FinanceResponse = z.infer<typeof financeResponseSchema>;
