/** Milestone: um objetivo que junta tarefas, com prazo opcional. */

import { z } from "zod";
import { isoDateSchema, requiredTextSchema } from "./_schema.base.ts";

export type MilestoneRefusal =
  | "invalid-id"
  | "title-required"
  | "invalid-date"
  | "invalid-status"
  | "milestone-not-found";

export const milestoneSchema = z.object({
  id: z.uuid("invalid-id"),
  title: requiredTextSchema("title-required"),
  dueDate: isoDateSchema("invalid-date").nullable(),
  /** O dia em que foi fechado; `null` enquanto está aberto. */
  closedDate: isoDateSchema("invalid-date").nullable(),
});

export type Milestone = z.infer<typeof milestoneSchema>;

/** Nasce aberto. */
export const createMilestoneRequestSchema = milestoneSchema
  .omit({ closedDate: true })
  .extend({ dueDate: milestoneSchema.shape.dueDate.default(null) });

/** O milestone que a Yuna pede para criar: o id quem dá é o servidor. */
export const newMilestoneSchema = createMilestoneRequestSchema.omit({ id: true });

/** O que não vier fica como está. */
export const editMilestoneRequestSchema = milestoneSchema
  .pick({ title: true, dueDate: true })
  .partial();

export const milestoneStatusRequestSchema = z.object({
  status: z.enum(["open", "closed"], "invalid-status"),
});

/** O milestone no endereço: um id malformado é de um milestone que não existe. */
export const milestoneAddressSchema = z.object({ milestoneId: z.uuid("milestone-not-found") });

export type CreateMilestoneRequest = z.infer<typeof createMilestoneRequestSchema>;
export type EditMilestoneRequest = z.infer<typeof editMilestoneRequestSchema>;
export type MilestoneStatus = z.infer<typeof milestoneStatusRequestSchema>["status"];

/** O dinheiro num sentido: o previsto é o que já foi mais o que falta. */
const milestoneMoneySchema = z.object({
  plannedInCents: z.number().int(),
  /** Pago ou recebido: o valor das tarefas fechadas. */
  settledInCents: z.number().int(),
  /** A pagar ou a receber: o valor das abertas. */
  openInCents: z.number().int(),
});

const milestoneSummarySchema = milestoneSchema.extend({
  taskCount: z.number().int(),
  closedCount: z.number().int(),
  /** De 0 a 1; sem tarefas, zero. */
  progress: z.number(),
  /** `null` quando nenhuma tarefa dele tem despesa. */
  expense: milestoneMoneySchema.nullable(),
  /** `null` quando nenhuma tarefa dele tem receita. */
  income: milestoneMoneySchema.nullable(),
});

export const milestoneListResponseSchema = z.object({
  today: z.iso.date(),
  /** Os abertos por prazo; depois os fechados, do mais recente para o mais antigo. */
  milestones: z.array(milestoneSummarySchema),
  /** Tarefas abertas sem milestone. */
  looseOpenCount: z.number().int(),
});

export type MilestoneMoney = z.infer<typeof milestoneMoneySchema>;
export type MilestoneSummary = z.infer<typeof milestoneSummarySchema>;
export type MilestoneListResponse = z.infer<typeof milestoneListResponseSchema>;
