/** Histórico (doc/business-rules/history.md). */

import { z } from "zod";
import { cycleReviewSchema } from "./cycle.schema.ts";
import { envelopeSchema } from "./envelope.schema.ts";
import { weeklySpendingToneSchema } from "./finance.schema.ts";
import { taskSchema } from "./task.schema.ts";
import { transactionSchema } from "./transaction.schema.ts";

/** BR-H05: a linha do tempo vem de 30 em 30. */
const TIMELINE_PAGE_SIZE = 30;

export const historyQuerySchema = z.object({
  timelineLimit: z
    .string()
    .regex(/^[1-9]\d*$/, "invalid-limit")
    .default(String(TIMELINE_PAGE_SIZE)),
});

const monthResultSchema = z.object({
  /** `AAAA-MM`. */
  month: z.string(),
  /** O mês atual, ainda incompleto. */
  isPartial: z.boolean(),
  incomeInCents: z.number().int(),
  expenseInCents: z.number().int(),
  savedInCents: z.number().int(),
});

const savingSummarySchema = z.object({
  closedCount: z.number().int(),
  averageRatio: z.number(),
  lowestRatio: z.number(),
  /** `AAAA-MM`. */
  worstMonth: z.string(),
});

const overrunEnvelopeSchema = z.object({
  envelope: envelopeSchema,
  monthsOver: z.number().int(),
});

const cycleResultSchema = z.object({
  cycle: z.object({ start: z.iso.date(), end: z.iso.date(), label: z.string() }),
  isCurrent: z.boolean(),
  plannedCount: z.number().int(),
  doneCount: z.number().int(),
  /** Gasto do dia a dia no ciclo. */
  spentInCents: z.number().int(),
  /** De 0 a 1. */
  spentRatio: z.number(),
  spentTone: weeklySpendingToneSchema,
});

const closedCyclesSummarySchema = z.object({
  closedCount: z.number().int(),
  doneRatio: z.number(),
  /** Máximo de tarefas concluídas num ciclo. */
  bestThroughput: z.number().int(),
  lowerSpendingWhenAllDone: z
    .object({ allDoneCount: z.number().int(), differenceInCents: z.number().int() })
    .nullable(),
});

const historyEventSchema = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("transaction"),
    date: z.iso.date(),
    transaction: transactionSchema,
  }),
  z.object({ source: z.literal("task"), date: z.iso.date(), task: taskSchema }),
]);

export const historyResponseSchema = z.object({
  today: z.iso.date(),
  months: z.object({
    /** Do mais antigo ao atual. */
    results: z.array(monthResultSchema),
    saving: savingSummarySchema.nullable(),
    overrun: overrunEnvelopeSchema.nullable(),
  }),
  cycles: z.object({
    /** O atual primeiro, depois do mais novo ao mais antigo. */
    results: z.array(cycleResultSchema),
    summary: closedCyclesSummarySchema.nullable(),
    reviews: z.array(cycleReviewSchema.extend({ cycleLabel: z.string() })),
    weeklyPlanInCents: z.number().int(),
  }),
  timeline: z.object({
    events: z.array(historyEventSchema),
    hasMore: z.boolean(),
    /** Para o nome do envelope de cada lançamento. */
    envelopes: z.array(envelopeSchema),
  }),
});

export type MonthResult = z.infer<typeof monthResultSchema>;
export type SavingSummary = z.infer<typeof savingSummarySchema>;
export type OverrunEnvelope = z.infer<typeof overrunEnvelopeSchema>;
export type CycleResult = z.infer<typeof cycleResultSchema>;
export type ClosedCyclesSummary = z.infer<typeof closedCyclesSummarySchema>;
export type HistoryEvent = z.infer<typeof historyEventSchema>;
export type HistoryResponse = z.infer<typeof historyResponseSchema>;
