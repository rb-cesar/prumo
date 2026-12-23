import { z } from "zod";
import type { TaskRefusal } from "./task.schema.ts";

export type ChatRefusal = "invalid-id" | "phrase-required" | "invalid-plan" | "nothing-marked";

/** Quem interpreta a frase. */
export const planDrafterEngineSchema = z.enum(["rules", "trained-model"]);

export type PlanDrafterEngine = z.infer<typeof planDrafterEngineSchema>;

/** O que a pessoa escolheu fazer com a frase. */
export const chatModeSchema = z.enum(["create", "find", "edit", "delete"]);

export type ChatMode = z.infer<typeof chatModeSchema>;

/** Os modos que procuram o que já existe, em vez de montar um plano. */
export const chatLookupModeSchema = chatModeSchema.exclude(["create"]);

export type ChatLookupMode = z.infer<typeof chatLookupModeSchema>;

export type FoundItem = { type: "task" | "milestone"; id: string };

/** Os avisos de "só atenção": a pessoa pode marcar mesmo assim. */
const attentionKindSchema = z.enum([
  "another-day",
  "over-budget",
  "negative-balance",
  "duplicate-today",
]);

const expenseCardSchema = z.object({
  /** É o id que a tarefa do gasto vai ter. */
  id: z.uuid("invalid-id"),
  description: z.string(),
  /** Como está no campo; o valor em centavos sai daqui. */
  amountText: z.string(),
  envelopeId: z.string().nullable(),
  suggestedEnvelopeId: z.string().nullable(),
  saidAnotherDay: z.boolean(),
  isMarked: z.boolean(),
  /** Avisos já vistos ao marcar. Um aviso fora desta lista desmarca o cartão. */
  seenAttention: z.array(attentionKindSchema),
  wasUnmarkedByNewAlert: z.boolean(),
});

const taskCardSchema = z.object({
  /** É o id que a tarefa vai ter. */
  id: z.uuid("invalid-id"),
  /** O que a pessoa disse; não se edita. */
  sourceText: z.string(),
  title: z.string(),
  /** `AAAA-MM-DD`, ou vazio se não há prazo. */
  dueDate: z.string(),
  /** `HH:MM`, ou vazio. */
  dueTime: z.string(),
  priority: z.enum(["high", "medium", "low"]),
  /** Já feita: grava fechada, hoje. */
  isDone: z.boolean(),
  amountText: z.string(),
  direction: z.enum(["expense", "income"]),
  isMarked: z.boolean(),
});

/** O plano em conferência. Fica no app, que o manda de volta a cada pedido. */
export const chatPlanSchema = z.object(
  {
    /** Liga cada frase do plano aos cartões que saíram dela. */
    requests: z.array(
      z.object({
        requestId: z.uuid("invalid-id"),
        phrase: z.string(),
        cardIds: z.array(z.string()),
      }),
    ),
    expenses: z.array(expenseCardSchema),
    tasks: z.array(taskCardSchema),
    /** Os valores ditos que deveriam estar em cartões. */
    writtenAmounts: z.array(z.number().int()),
    /** Trechos da última frase que o motor não sabe fazer. */
    unsupportedPieces: z.array(z.string()),
  },
  "invalid-plan",
);

export type ExpenseCard = Readonly<z.infer<typeof expenseCardSchema>>;
export type TaskCard = Readonly<z.infer<typeof taskCardSchema>>;
export type ChatPlan = z.infer<typeof chatPlanSchema>;
export type ExpensePlan = readonly ExpenseCard[];
export type TaskPlan = readonly TaskCard[];

const expenseChangeSchema = expenseCardSchema
  .pick({ description: true, amountText: true, envelopeId: true })
  .partial();

const taskChangeSchema = taskCardSchema
  .omit({ id: true, sourceText: true, isMarked: true })
  .partial();

export type ExpenseCardChange = Partial<
  Pick<ExpenseCard, "description" | "amountText" | "envelopeId">
>;
export type TaskCardChange = Partial<Omit<TaskCard, "id" | "sourceText" | "isMarked">>;

export const chatPlanChangeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("toggle-expense"), cardId: z.string() }),
  z.object({ type: z.literal("change-expense"), cardId: z.string(), change: expenseChangeSchema }),
  z.object({ type: z.literal("toggle-task"), cardId: z.string() }),
  z.object({ type: z.literal("change-task"), cardId: z.string(), change: taskChangeSchema }),
]);

export type ChatPlanChange = z.infer<typeof chatPlanChangeSchema>;

/** "Precisa resolver": com um destes, o cartão não pode ser marcado. */
export type BlockingAlert = "missing-amount" | "missing-description" | "missing-envelope";

export type AttentionAlert =
  | { kind: "another-day" }
  | { kind: "over-budget"; envelopeName: string; totalInCents: number; budgetInCents: number }
  | { kind: "negative-balance"; balanceInCents: number }
  | { kind: "duplicate-today" };

export type EvaluatedExpenseCard = {
  id: string;
  description: string;
  amountText: string;
  amountInCents: number | null;
  envelopeId: string | null;
  envelope: { id: string; name: string; budgetInCents: number } | null;
  suggestedEnvelopeId: string | null;
  isMarked: boolean;
  wasUnmarkedByNewAlert: boolean;
  blocking: BlockingAlert[];
  attention: AttentionAlert[];
  /** Quanto o envelope terá no mês depois de gravar; só no cartão marcado e com envelope. */
  envelopeTotalAfterInCents: number | null;
};

export type TaskCardProblem = TaskRefusal | "amount-not-a-number";

export type EvaluatedTaskCard = TaskCard & {
  problem: TaskCardProblem | null;
  /** `null` sem valor ou com problema no cartão. */
  amountInCents: number | null;
};

export const chatMessageRequestSchema = z.object({
  /** Vêm do app: repetir o pedido não cria outro registro. */
  requestId: z.uuid("invalid-id"),
  sessionId: z.uuid("invalid-id"),
  phrase: z.string("phrase-required").trim().min(1, "phrase-required"),
  plan: chatPlanSchema,
});

export const chatPlanChangeRequestSchema = z.object({
  plan: chatPlanSchema,
  change: chatPlanChangeSchema,
});

export const chatPlanRequestSchema = z.object({ plan: chatPlanSchema });

export const chatSessionAddressSchema = z.object({ sessionId: z.uuid("invalid-id") });

export const chatLookupRequestSchema = z.object({
  requestId: z.uuid("invalid-id"),
  sessionId: z.uuid("invalid-id"),
  mode: chatLookupModeSchema,
  phrase: z.string("phrase-required").trim().min(1, "phrase-required"),
});

export type ChatLookupRequest = z.infer<typeof chatLookupRequestSchema>;
export type ChatLookupResponse = { found: FoundItem[] };
export type ChatMessageRequest = z.infer<typeof chatMessageRequestSchema>;
export type ChatPlanChangeRequest = z.infer<typeof chatPlanChangeRequestSchema>;

/** Por que o último pedido não mudou o plano. */
export type ChatNotice = "drafter-failed" | "cannot-change-plan";

/** O plano já conferido, como a tela o mostra. */
export type ChatBoard = {
  today: string;
  envelopes: Array<{ id: string; name: string; budgetInCents: number }>;
  /** O que a pessoa escreveu e que está no plano (ou ficou sem resposta). */
  phrases: string[];
  expenses: EvaluatedExpenseCard[];
  tasks: EvaluatedTaskCard[];
  cardCount: number;
  markedCount: number;
  unsupportedPieces: string[];
  /** Os valores ditos que não entraram em cartão nenhum. */
  amountsLeftOut: number[];
};

export type ChatPlanResponse = { plan: ChatPlan; board: ChatBoard };

export type ChatMessageResponse = ChatPlanResponse & {
  notice: ChatNotice | null;
  engine: PlanDrafterEngine;
};

export type ChatConfirmationResponse = {
  expenses: Array<{ id: string; description: string; amountInCents: number; envelopeId: string }>;
  tasks: Array<{ id: string; title: string }>;
};

export type ChatSessionListResponse = {
  /** Quem responde quando nada falha. */
  engine: PlanDrafterEngine;
  /** `updatedAt` é o instante do último pedido, em ISO 8601. */
  sessions: Array<{ id: string; title: string; updatedAt: string }>;
};

export type ChatSessionResponse = {
  requests: Array<{
    id: string;
    phrase: string;
    sentOn: string;
    mode: ChatMode;
    /** O que a busca acha agora; vazio num pedido de criação. */
    found: FoundItem[];
    outcome: "confirmed" | "cancelled" | null;
    /** Os gastos como ficaram ao confirmar ou cancelar. */
    expenses: Array<{
      description: string;
      amountInCents: number | null;
      envelopeName: string | null;
      wasMarked: boolean;
    }>;
  }>;
};
