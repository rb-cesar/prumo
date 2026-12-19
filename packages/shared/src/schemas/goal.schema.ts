/** Meta de guardar (doc/business-rules/goals.md): o que o app pede à API e o que ela responde. */

import { z } from "zod";
import {
  isoDateSchema,
  nonNegativeCentsSchema,
  positiveCentsSchema,
  requiredTextSchema,
} from "./_schema.base.ts";

/** Por que um pedido sobre metas é recusado: a tela traduz o motivo em texto. */
export type GoalRefusal =
  | "invalid-id"
  | "title-required"
  | "invalid-target"
  | "invalid-initial-saved"
  | "invalid-due-date"
  | "due-date-in-past"
  | "invalid-amount"
  | "goal-not-found";

// ------------------------------------------------------------ a meta

/**
 * Uma meta (BR-M01). Confere o pedido de criar e o que vem do banco. O id vem do aparelho: repetir o
 * pedido grava a mesma meta, não outra.
 */
export const goalSchema = z.object({
  id: z.uuid("invalid-id"),
  title: requiredTextSchema("title-required"),
  targetInCents: positiveCentsSchema("invalid-target"),
  /** Quanto a pessoa já tinha guardado ao criar a meta; os aportes somam por cima. */
  initialSavedInCents: nonNegativeCentsSchema("invalid-initial-saved"),
  /** Prazo, `AAAA-MM-DD`. */
  dueDate: isoDateSchema("invalid-due-date"),
});

export type Goal = z.infer<typeof goalSchema>;

// ------------------------------------------------------------ pedidos

/** BR-M03. O id é do lançamento que o aporte gera, e também vem do aparelho. */
export const contributeToGoalRequestSchema = z.object({
  transactionId: z.uuid("invalid-id"),
  amountInCents: positiveCentsSchema("invalid-amount"),
});

/** A meta no endereço (`/goals/:goalId`): um id malformado é de uma meta que não existe. */
export const goalAddressSchema = z.object({ goalId: z.uuid("goal-not-found") });

export type ContributeToGoalRequest = z.input<typeof contributeToGoalRequestSchema>;

// ------------------------------------------------------------ respostas

/** Curto prazo é até 3 meses; depois disso, longo (BR-M06). */
const goalHorizonSchema = z.enum(["short", "long"]);

/** Quanto guardar por semana ou por mês para chegar ao alvo no prazo (BR-M04). */
const paceSuggestionSchema = z.object({
  period: z.enum(["week", "month"]),
  amountInCents: z.number().int(),
});

/** Uma meta com tudo o que se sabe dela hoje. */
export const goalResponseSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  targetInCents: z.number().int(),
  dueDate: z.iso.date(),
  /** BR-M02: o valor inicial mais os aportes. */
  savedInCents: z.number().int(),
  isCompleted: z.boolean(),
  /** De 0 a 1. */
  ratio: z.number(),
  horizon: goalHorizonSchema,
  /** Negativo se o prazo já venceu. */
  daysLeft: z.number().int(),
  /** `null` quando já não falta nada. */
  pace: paceSuggestionSchema.nullable(),
});

/** A meta em foco (BR-M08), ou por que não há uma. */
const goalFocusSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("no-goals") }),
  z.object({ status: z.literal("all-completed") }),
  z.object({ status: z.literal("in-focus"), goal: goalResponseSchema }),
]);

/** Todas as metas de um dia, o prazo mais próximo primeiro. */
export const goalListResponseSchema = z.object({
  /** O dia em que as contas foram feitas, `AAAA-MM-DD`. */
  today: z.iso.date(),
  /** A aba em que a tela abre (BR-M06). */
  initialHorizon: goalHorizonSchema,
  focus: goalFocusSchema,
  goals: z.array(goalResponseSchema),
});

export type GoalHorizon = z.output<typeof goalHorizonSchema>;
export type PaceSuggestion = z.output<typeof paceSuggestionSchema>;
export type GoalResponse = z.output<typeof goalResponseSchema>;
export type GoalFocus = z.output<typeof goalFocusSchema>;
export type GoalListResponse = z.output<typeof goalListResponseSchema>;
