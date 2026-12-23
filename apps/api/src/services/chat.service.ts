import type {
  ChatConfirmationResponse,
  ChatLookupRequest,
  ChatLookupResponse,
  ChatMessageRequest,
  ChatMessageResponse,
  ChatMode,
  ChatPlan,
  ChatPlanChangeRequest,
  ChatPlanResponse,
  ChatRefusal,
  ChatSessionListResponse,
  ChatSessionResponse,
  FoundItem,
  PlanDrafterEngine,
} from "@prumo/shared/schemas/chat.schema";
import { type CreateTaskRequest, createTaskRequestSchema } from "@prumo/shared/schemas/task.schema";
import type { TrainingPhraseListResponse } from "@prumo/shared/schemas/training.schema";
import { ValidationError } from "../helpers/application-error.ts";
import { findByPhrase, type Searchable } from "../helpers/find-by-phrase.ts";
import type { PlanDrafter, PlanDraftResult } from "../infra/chat-engines/plan-drafter.ts";
import type { Clock } from "../infra/clock.ts";
import type { ChatRequestRepository } from "../repositories/chat-request.repository.ts";
import type { EnvelopeRepository } from "../repositories/envelope.repository.ts";
import type { MilestoneRepository } from "../repositories/milestone.repository.ts";
import type { OpeningBalanceRepository } from "../repositories/opening-balance.repository.ts";
import type { TaskRepository } from "../repositories/task.repository.ts";
import type { ChatReview } from "../schemas/chat-request.schema.ts";
import { parsePlanDraft } from "../schemas/plan-draft.schema.ts";
import type { PlanContext } from "./card-alerts.service.ts";
import type { ChatPlanService } from "./chat-plan.service.ts";
import type { ConfirmedExpense, ExpensePlanService } from "./expense-plan.service.ts";
import type { LedgerService } from "./ledger.service.ts";
import type { TaskService } from "./task.service.ts";
import type { TaskPlanService } from "./task-plan.service.ts";

export type ChatDependencies = {
  chatRequestRepository: ChatRequestRepository;
  envelopeRepository: EnvelopeRepository;
  taskRepository: TaskRepository;
  milestoneRepository: MilestoneRepository;
  openingBalanceRepository: OpeningBalanceRepository;
  planDrafter: PlanDrafter;
  /** Quem responde quando nada falha. */
  engine: PlanDrafterEngine;
  chatPlanService: ChatPlanService;
  expensePlanService: ExpensePlanService;
  taskPlanService: TaskPlanService;
  ledgerService: LedgerService;
  taskService: TaskService;
  clock: Clock;
};

export class ChatService {
  private readonly dependencies: ChatDependencies;

  constructor(dependencies: ChatDependencies) {
    this.dependencies = dependencies;
  }

  /** A frase vai para o histórico com o que voltou, mesmo se o motor falhar. */
  async send(message: ChatMessageRequest): Promise<ChatMessageResponse> {
    const { planDrafter, chatPlanService, clock, engine } = this.dependencies;
    const { requestId, phrase, plan } = message;
    const context = await this.context();
    const envelopeNames = context.envelopes.map((envelope) => envelope.name);

    let result: PlanDraftResult = { engine, response: null };
    let failure: string | null = null;
    try {
      result = await planDrafter.draftPlan({ phrase, today: clock.today(), envelopeNames });
    } catch (error) {
      console.error(error);
      failure = error instanceof Error ? error.message : String(error);
    }
    const draft = parsePlanDraft(result.response);
    if (draft === null) failure ??= "resposta fora do formato";

    await this.dependencies.chatRequestRepository.save({
      id: requestId,
      sessionId: message.sessionId,
      phrase,
      mode: "create",
      sentOn: clock.today(),
      engine: result.engine,
      envelopeNames,
      reply: result.response,
      failure,
      review: null,
    });

    const received =
      draft === null
        ? { plan, notice: "drafter-failed" as const }
        : chatPlanService.receive(plan, { requestId, phrase, items: draft.items }, context);
    return {
      plan: received.plan,
      board: chatPlanService.boardOf(chatPlanService.settled(received.plan, context), context),
      notice: received.notice,
      engine: result.engine,
    };
  }

  /** Pesquisar, editar e excluir começam por achar; o pedido fica na conversa, e nada muda. */
  async lookup(request: ChatLookupRequest): Promise<ChatLookupResponse> {
    const { requestId, sessionId, phrase, mode } = request;
    const { chatRequestRepository, clock } = this.dependencies;
    await chatRequestRepository.save({
      id: requestId,
      sessionId,
      phrase,
      mode,
      sentOn: clock.today(),
      engine: "rules",
      envelopeNames: [],
      reply: null,
      failure: null,
      review: null,
    });
    return { found: findByPhrase(await this.searchables(), phrase, mode, clock.today()) };
  }

  /** O que mudou nas finanças desde o último pedido vale também para o plano que o app guardou. */
  async check(plan: ChatPlan): Promise<ChatPlanResponse> {
    const { chatPlanService } = this.dependencies;
    const context = await this.context();
    const settled = chatPlanService.settled(plan, context);
    return { plan: settled, board: chatPlanService.boardOf(settled, context) };
  }

  /** BR-C11: ajustar um cartão refaz os avisos. */
  async change({ plan, change }: ChatPlanChangeRequest): Promise<ChatPlanResponse> {
    const { chatPlanService } = this.dependencies;
    const context = await this.context();
    const changed = chatPlanService.change(plan, change, context);
    return { plan: changed, board: chatPlanService.boardOf(changed, context) };
  }

  /** BR-C02: grava só os marcados, todos ou nenhum. */
  async confirm(plan: ChatPlan): Promise<ChatConfirmationResponse> {
    const { chatPlanService, expensePlanService, taskPlanService } = this.dependencies;
    const context = await this.context();
    const settled = chatPlanService.settled(plan, context);
    const expenses = expensePlanService.confirmedExpenses(settled.expenses);
    const tasks = taskPlanService.confirmedTasks(settled.tasks, context.today);
    if (expenses.length + tasks.length === 0) {
      throw new ValidationError<ChatRefusal>("nothing-marked");
    }
    const paid = expenses.map((expense) => this.paidTaskOf(expense, context.today));
    await this.dependencies.taskService.createAll([...paid, ...tasks], "chat");
    await this.rememberReview("confirmed", settled, context);
    return { expenses, tasks: tasks.map(({ id, title }) => ({ id, title })) };
  }

  /** Não grava nada; só o histórico anota como os cartões estavam. */
  async cancel(plan: ChatPlan): Promise<void> {
    await this.rememberReview("cancelled", plan, await this.context());
  }

  async sessions(): Promise<ChatSessionListResponse> {
    return {
      engine: this.dependencies.engine,
      sessions: await this.dependencies.chatRequestRepository.listSessions(),
    };
  }

  /** As frases de criar, com o que o motor propôs e como a pessoa deixou os cartões. */
  async trainingPhrases(): Promise<TrainingPhraseListResponse> {
    const requests = await this.dependencies.chatRequestRepository.listCreations();
    return {
      phrases: requests.map(({ id, phrase, sentOn, reply, review }) => ({
        id,
        phrase,
        sentOn,
        reply,
        review,
      })),
    };
  }

  async session(sessionId: string): Promise<ChatSessionResponse> {
    const requests = await this.dependencies.chatRequestRepository.listOfSession(sessionId);
    const items = await this.searchables();
    return {
      requests: requests.map(({ id, phrase, mode, sentOn, review }) => ({
        id,
        phrase,
        mode,
        sentOn,
        found: this.foundAgain(items, phrase, mode, sentOn),
        outcome: review?.outcome ?? null,
        expenses: review?.cards ?? [],
      })),
    };
  }

  /** O dia do pedido dá sentido a "sexta"; o que mudou depois aparece como está agora. */
  private foundAgain(
    items: Searchable[],
    phrase: string,
    mode: ChatMode,
    sentOn: string,
  ): FoundItem[] {
    return mode === "create" ? [] : findByPhrase(items, phrase, mode, sentOn);
  }

  private async searchables(): Promise<Searchable[]> {
    const [tasks, milestones] = await Promise.all([
      this.dependencies.taskRepository.list(),
      this.dependencies.milestoneRepository.list(),
    ]);
    return [
      ...tasks.map(({ id, title, dueDate, status }) => ({
        type: "task" as const,
        id,
        title,
        dueDate,
        isClosed: status === "closed",
      })),
      ...milestones.map(({ id, title, dueDate, closedDate }) => ({
        type: "milestone" as const,
        id,
        title,
        dueDate,
        isClosed: closedDate !== null,
      })),
    ];
  }

  /** Um gasto é uma tarefa que já nasce paga, hoje. */
  private paidTaskOf(
    { id, description, amountInCents, envelopeId }: ConfirmedExpense,
    today: string,
  ): CreateTaskRequest {
    return createTaskRequestSchema.parse({
      id,
      title: description,
      money: { amountInCents, direction: "expense", envelopeId },
      closedDate: today,
    });
  }

  private async rememberReview(
    outcome: ChatReview["outcome"],
    plan: ChatPlan,
    context: PlanContext,
  ): Promise<void> {
    const { expensePlanService, taskPlanService, chatRequestRepository } = this.dependencies;
    for (const { requestId, cardIds } of plan.requests) {
      if (cardIds.length === 0) continue;
      const cards = expensePlanService.reviewedCards(plan.expenses, cardIds, context);
      const tasks = taskPlanService.reviewedCards(plan.tasks, cardIds);
      await chatRequestRepository.saveReview(requestId, { outcome, cards, tasks });
    }
  }

  private async context(): Promise<PlanContext> {
    const [envelopes, tasks, openingBalanceInCents] = await Promise.all([
      this.dependencies.envelopeRepository.list(),
      this.dependencies.taskRepository.list(),
      this.dependencies.openingBalanceRepository.get(),
    ]);
    return {
      envelopes,
      entries: this.dependencies.ledgerService.entriesOf(tasks),
      openingBalanceInCents,
      today: this.dependencies.clock.today(),
    };
  }
}
