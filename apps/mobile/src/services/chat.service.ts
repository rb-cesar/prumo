import { type IdGenerator, generateId as newDeviceId } from "@prumo/shared/helpers/ids";
import type { PlanDrafter } from "../infra/chat-engines/plan-drafter";
import { PlanDrafterFactory } from "../infra/chat-engines/plan-drafter-factory";
import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import {
  type ChatRequestRepository,
  SqliteChatRequestRepository,
} from "../repositories/chat-request.repository";
import type { ChatReview, PlanDrafterEngine } from "../schemas/chat-request.schema";
import type { Envelope } from "../schemas/envelope.schema";
import type {
  DraftedExpense,
  ExpenseCardChange,
  ExpensePlan,
} from "../schemas/expense-plan.schema";
import { parsePlanDraft } from "../schemas/plan-draft.schema";
import type { DraftedTask, TaskCardChange, TaskPlan } from "../schemas/task-plan.schema";
import { ServiceBase } from "./_service.base";
import type { PlanContext } from "./card-alerts.service";
import {
  type ConfirmedExpense,
  type EvaluatedCard,
  ExpensePlanService,
} from "./expense-plan.service";
import { PhraseService } from "./phrase.service";
import { TaskService } from "./task.service";
import { type ConfirmedTask, type EvaluatedTaskCard, TaskPlanService } from "./task-plan.service";
import { TransactionService } from "./transaction.service";

/** Uma frase que virou cartões: liga o registro dela no histórico aos cartões do plano. */
export type PlannedRequest = { requestId: string; cardIds: string[] };

/** O que está em conferência no chat: o que a pessoa escreveu e os cartões que saíram disso. */
export type ChatPlan = {
  /** O que a pessoa escreveu e que está no plano (ou ficou sem resposta). */
  phrases: string[];
  plannedRequests: PlannedRequest[];
  expenses: ExpensePlan;
  tasks: TaskPlan;
  /** Os valores ditos que deveriam estar em cartões. */
  writtenAmounts: number[];
  /** Trechos da última frase que o motor não sabe fazer. */
  unsupportedPieces: string[];
};

/** O que o motor devolveu para uma frase, já no formato do app e com os ids. */
export type ChatReply = {
  requestId: string;
  phrase: string;
  expenses: DraftedExpense[];
  tasks: DraftedTask[];
  unsupportedPieces: string[];
};

export type ChatAnswer = {
  /** `null` quando a resposta veio fora do formato. */
  reply: ChatReply | null;
  /** Quanto o motor levou, em segundos. */
  seconds: number;
};

/** O que a tela do chat mostra do plano, já conferido. */
export type ChatBoard = {
  today: string;
  envelopes: readonly Envelope[];
  /** O que a pessoa escreveu e que está no plano (ou ficou sem resposta). */
  phrases: string[];
  expenses: EvaluatedCard[];
  tasks: EvaluatedTaskCard[];
  /** Gastos e tarefas juntos. */
  cardCount: number;
  markedCount: number;
  /** Trechos que o motor não sabe fazer. */
  unsupportedPieces: string[];
  /** Os valores ditos que não entraram em cartão nenhum. */
  amountsLeftOut: number[];
};

/** O que foi gravado numa confirmação. */
export type ConfirmedPlan = { expenses: ConfirmedExpense[]; tasks: ConfirmedTask[] };

const emptyPlan: ChatPlan = {
  phrases: [],
  plannedRequests: [],
  expenses: [],
  tasks: [],
  writtenAmounts: [],
  unsupportedPieces: [],
};

/** Os pedidos do chat: pedir um plano ao motor, acrescentar ao que está em conferência, confirmar ou cancelar. */
export class ChatService extends ServiceBase {
  private readonly chatRequestRepository: ChatRequestRepository;
  private readonly planDrafter: PlanDrafter;
  private readonly transactionService: TransactionService;
  private readonly taskService: TaskService;
  private readonly clock: Clock;
  private readonly generateId: IdGenerator;
  private readonly phraseService: PhraseService;
  private readonly expensePlanService: ExpensePlanService;
  private readonly taskPlanService: TaskPlanService;

  constructor(
    chatRequestRepository: ChatRequestRepository = new SqliteChatRequestRepository(),
    planDrafter: PlanDrafter = new PlanDrafterFactory().create(),
    transactionService: TransactionService = new TransactionService(),
    taskService: TaskService = new TaskService(),
    clock: Clock = new SystemClock(),
    generateId: IdGenerator = newDeviceId,
    phraseService = new PhraseService(),
    expensePlanService = new ExpensePlanService(),
    taskPlanService = new TaskPlanService(),
  ) {
    super();
    this.chatRequestRepository = chatRequestRepository;
    this.planDrafter = planDrafter;
    this.transactionService = transactionService;
    this.taskService = taskService;
    this.clock = clock;
    this.generateId = generateId;
    this.phraseService = phraseService;
    this.expensePlanService = expensePlanService;
    this.taskPlanService = taskPlanService;
  }

  /** Quem interpreta as frases: a tela diz isso à pessoa. */
  get engine(): PlanDrafterEngine {
    return this.planDrafter.engine;
  }

  emptyPlan(): ChatPlan {
    return emptyPlan;
  }

  /** Pede o rascunho ao motor e guarda no histórico a frase com o que voltou, mesmo se falhar. */
  async ask(phrase: string, envelopeNames: string[]): Promise<ChatAnswer> {
    const today = this.clock.today();
    const requestId = this.generateId();
    const remember = (reply: unknown, failure: string | null) =>
      this.keepInHistory(() =>
        this.chatRequestRepository.save({
          id: requestId,
          phrase,
          sentOn: today,
          engine: this.planDrafter.engine,
          envelopeNames,
          reply,
          failure,
          review: null,
        }),
      );

    const startedAt = this.clock.now().getTime();
    let response: unknown;
    try {
      response = await this.planDrafter.draftPlan({ phrase, today, envelopeNames });
    } catch (error) {
      await remember(null, error instanceof Error ? error.message : String(error));
      throw error;
    }
    const seconds = (this.clock.now().getTime() - startedAt) / 1000;
    const draft = parsePlanDraft(response);
    await remember(response, draft === null ? "resposta fora do formato" : null);
    if (draft === null) return { reply: null, seconds };

    return {
      seconds,
      reply: {
        requestId,
        phrase,
        expenses: draft.items.flatMap((item) =>
          item.action === "createExpense" ? [{ ...item, id: this.generateId() }] : [],
        ),
        tasks: draft.items.flatMap((item) =>
          item.action === "createTask" ? [{ ...item, id: this.generateId() }] : [],
        ),
        unsupportedPieces: draft.items.flatMap((item) =>
          item.action === "unsupported" ? [item.sourceText] : [],
        ),
      },
    };
  }

  /**
   * Junta a resposta ao plano em conferência. `null`: já há um plano e a resposta não traz gasto nem
   * tarefa nova, o que seria corrigir conversando (o app ainda não faz).
   */
  receive(plan: ChatPlan, reply: ChatReply, context: PlanContext): ChatPlan | null {
    const hasPlan = this.cardCount(plan) > 0;
    const { phrase, expenses, tasks, unsupportedPieces } = reply;
    if (expenses.length + tasks.length === 0) {
      return hasPlan ? null : { ...emptyPlan, phrases: [phrase], unsupportedPieces: [phrase] };
    }
    const previous = hasPlan ? plan : emptyPlan;
    const cardIds = [...expenses, ...tasks].map((card) => card.id);
    const expenseText = this.phraseService.withoutPieces(phrase, [
      ...tasks.map((task) => task.sourceText),
      ...unsupportedPieces,
    ]);
    return {
      phrases: [...previous.phrases, phrase],
      plannedRequests: [...previous.plannedRequests, { requestId: reply.requestId, cardIds }],
      expenses: this.expensePlanService.add(previous.expenses, expenseText, expenses, context),
      tasks: this.taskPlanService.add(previous.tasks, tasks, context.today),
      writtenAmounts: [
        ...previous.writtenAmounts,
        ...this.phraseService.amountsExpectedInCards(phrase, unsupportedPieces),
      ],
      unsupportedPieces,
    };
  }

  boardOf(plan: ChatPlan, context: PlanContext): ChatBoard {
    return {
      today: context.today,
      envelopes: context.envelopes,
      phrases: plan.phrases,
      expenses: this.expensePlanService.evaluatedCards(plan.expenses, context),
      tasks: this.taskPlanService.evaluatedCards(plan.tasks, context.today),
      cardCount: this.cardCount(plan),
      markedCount: this.markedCount(plan),
      unsupportedPieces: plan.unsupportedPieces,
      amountsLeftOut: this.amountsLeftOut(plan),
    };
  }

  /** O plano com as regras de marcação reaplicadas sobre o que está gravado agora. */
  settledWith(plan: ChatPlan, context: PlanContext): ChatPlan {
    return { ...plan, expenses: this.expensePlanService.settledWith(plan.expenses, context) };
  }

  toggleExpense(plan: ChatPlan, cardId: string, context: PlanContext): ChatPlan {
    const { expenses } = this.settledWith(plan, context);
    return { ...plan, expenses: this.expensePlanService.toggle(expenses, cardId, context) };
  }

  changeExpense(
    plan: ChatPlan,
    cardId: string,
    change: ExpenseCardChange,
    context: PlanContext,
  ): ChatPlan {
    const { expenses } = this.settledWith(plan, context);
    return { ...plan, expenses: this.expensePlanService.change(expenses, cardId, change, context) };
  }

  toggleTask(plan: ChatPlan, cardId: string): ChatPlan {
    return { ...plan, tasks: this.taskPlanService.toggle(plan.tasks, cardId, this.clock.today()) };
  }

  changeTask(plan: ChatPlan, cardId: string, change: TaskCardChange): ChatPlan {
    const today = this.clock.today();
    return { ...plan, tasks: this.taskPlanService.change(plan.tasks, cardId, change, today) };
  }

  /** Gastos e tarefas juntos. */
  cardCount(plan: ChatPlan): number {
    return plan.expenses.length + plan.tasks.length;
  }

  markedCount(plan: ChatPlan): number {
    return (
      this.expensePlanService.markedCount(plan.expenses) +
      this.taskPlanService.markedCount(plan.tasks)
    );
  }

  /** Os valores ditos que não entraram em cartão nenhum (BR-C03). */
  amountsLeftOut(plan: ChatPlan): number[] {
    if (this.cardCount(plan) === 0) return [];
    const notInTasks = this.phraseService.withoutCovered(
      plan.writtenAmounts,
      this.taskPlanService.amountsInCents(plan.tasks),
    );
    return this.expensePlanService.amountsLeftOut(plan.expenses, notInTasks);
  }

  /**
   * BR-C02: grava só os marcados; `null` quando não há nenhum. Os gastos e as tarefas são conferidos
   * por inteiro antes de qualquer gravação; só uma falha de banco pode deixar um grupo gravado sem o
   * outro.
   */
  async confirm(plan: ChatPlan, context: PlanContext): Promise<ConfirmedPlan | null> {
    const settled = this.settledWith(plan, context);
    const expenses = this.expensePlanService.confirmedExpenses(settled.expenses);
    const tasks = this.taskPlanService.confirmedTasks(settled.tasks, context.today);
    if (expenses.length + tasks.length === 0) return null;
    if (expenses.length > 0) await this.transactionService.createExpenses(expenses);
    if (tasks.length > 0) await this.taskService.createTasks(tasks);
    this.rememberReview("confirmed", settled, context);
    return { expenses, tasks };
  }

  /** Nada é gravado; só o histórico anota como os cartões estavam. */
  cancel(plan: ChatPlan, context: PlanContext): void {
    this.rememberReview("cancelled", plan, context);
  }

  /** Anota no histórico como os cartões de cada frase ficaram. Ninguém espera por isso. */
  private rememberReview(
    outcome: ChatReview["outcome"],
    plan: ChatPlan,
    context: PlanContext,
  ): void {
    for (const { requestId, cardIds } of plan.plannedRequests) {
      const cards = this.expensePlanService.reviewedCards(plan.expenses, cardIds, context);
      void this.keepInHistory(() =>
        this.chatRequestRepository.saveReview(requestId, { outcome, cards }),
      );
    }
  }

  /** O histórico serve para treinar depois: se não der para gravar nele, o chat segue. */
  private async keepInHistory(write: () => Promise<void>): Promise<void> {
    try {
      await write();
    } catch (error) {
      console.error(error);
    }
  }
}
