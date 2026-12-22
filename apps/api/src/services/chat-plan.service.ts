import type {
  ChatBoard,
  ChatNotice,
  ChatPlan,
  ChatPlanChange,
  ExpenseCardChange,
  TaskCardChange,
} from "@prumo/shared/schemas/chat.schema";
import type { PlanDraft } from "../schemas/plan-draft.schema.ts";
import type { PlanContext } from "./card-alerts.service.ts";
import type { ExpensePlanService } from "./expense-plan.service.ts";
import type { PhraseService } from "./phrase.service.ts";
import type { TaskPlanService } from "./task-plan.service.ts";

export type ReceivedPhrase = {
  requestId: string;
  phrase: string;
  items: PlanDraft["items"];
};

const emptyPlan: ChatPlan = {
  requests: [],
  expenses: [],
  tasks: [],
  writtenAmounts: [],
  unsupportedPieces: [],
};

/** Gastos e tarefas em conferência, como um plano só. */
export class ChatPlanService {
  private readonly phraseService: PhraseService;
  private readonly expensePlanService: ExpensePlanService;
  private readonly taskPlanService: TaskPlanService;
  private readonly generateId: () => string;

  constructor(
    phraseService: PhraseService,
    expensePlanService: ExpensePlanService,
    taskPlanService: TaskPlanService,
    generateId: () => string,
  ) {
    this.phraseService = phraseService;
    this.expensePlanService = expensePlanService;
    this.taskPlanService = taskPlanService;
    this.generateId = generateId;
  }

  /**
   * Junta a frase ao plano. Se já há um plano e a frase não traz nada novo, seria corrigir
   * conversando, o que o app ainda não faz.
   */
  receive(
    plan: ChatPlan,
    { requestId, phrase, items }: ReceivedPhrase,
    context: PlanContext,
  ): { plan: ChatPlan; notice: ChatNotice | null } {
    const expenses = items.flatMap((item) =>
      item.action === "createExpense" ? [{ ...item, id: this.generateId() }] : [],
    );
    const tasks = items.flatMap((item) =>
      item.action === "createTask" ? [{ ...item, id: this.generateId() }] : [],
    );
    const unsupportedPieces = items.flatMap((item) =>
      item.action === "unsupported" ? [item.sourceText] : [],
    );
    const hasPlan = this.cardCount(plan) > 0;

    if (expenses.length + tasks.length === 0) {
      if (hasPlan) return { plan, notice: "cannot-change-plan" };
      const unanswered = { requestId, phrase, cardIds: [] };
      return {
        plan: { ...emptyPlan, requests: [unanswered], unsupportedPieces: [phrase] },
        notice: null,
      };
    }

    const previous = hasPlan ? plan : emptyPlan;
    const cardIds = [...expenses, ...tasks].map((card) => card.id);
    const expenseText = this.phraseService.withoutPieces(phrase, [
      ...tasks.map((task) => task.sourceText),
      ...unsupportedPieces,
    ]);
    return {
      notice: null,
      plan: {
        requests: [...previous.requests, { requestId, phrase, cardIds }],
        expenses: [
          ...this.expensePlanService.add(previous.expenses, expenseText, expenses, context),
        ],
        tasks: [...this.taskPlanService.add(previous.tasks, tasks, context.today)],
        writtenAmounts: [
          ...previous.writtenAmounts,
          ...this.phraseService.amountsExpectedInCards(phrase, unsupportedPieces),
        ],
        unsupportedPieces,
      },
    };
  }

  change(plan: ChatPlan, change: ChatPlanChange, context: PlanContext): ChatPlan {
    const { expenses } = this.settled(plan, context);
    const { tasks } = plan;
    const { today } = context;
    // JSON não traz undefined: os casts abaixo só acertam o tipo.
    switch (change.type) {
      case "toggle-expense":
        return {
          ...plan,
          expenses: [...this.expensePlanService.toggle(expenses, change.cardId, context)],
        };
      case "change-expense":
        return {
          ...plan,
          expenses: [
            ...this.expensePlanService.change(
              expenses,
              change.cardId,
              change.change as ExpenseCardChange,
              context,
            ),
          ],
        };
      case "toggle-task":
        return {
          ...plan,
          expenses: [...expenses],
          tasks: [...this.taskPlanService.toggle(tasks, change.cardId, today)],
        };
      case "change-task":
        return {
          ...plan,
          expenses: [...expenses],
          tasks: [
            ...this.taskPlanService.change(
              tasks,
              change.cardId,
              change.change as TaskCardChange,
              today,
            ),
          ],
        };
    }
  }

  /** As marcas reaplicadas sobre o que está gravado agora. */
  settled(plan: ChatPlan, context: PlanContext): ChatPlan {
    return {
      ...plan,
      expenses: [...this.expensePlanService.settledWith(plan.expenses, context)],
    };
  }

  boardOf(plan: ChatPlan, context: PlanContext): ChatBoard {
    return {
      today: context.today,
      envelopes: context.envelopes.map(({ id, name, budgetInCents }) => ({
        id,
        name,
        budgetInCents,
      })),
      phrases: plan.requests.map((request) => request.phrase),
      expenses: this.expensePlanService.evaluatedCards(plan.expenses, context),
      tasks: this.taskPlanService.evaluatedCards(plan.tasks, context.today),
      cardCount: this.cardCount(plan),
      markedCount:
        this.expensePlanService.markedCount(plan.expenses) +
        this.taskPlanService.markedCount(plan.tasks),
      unsupportedPieces: plan.unsupportedPieces,
      amountsLeftOut: this.amountsLeftOut(plan),
    };
  }

  private cardCount(plan: ChatPlan): number {
    return plan.expenses.length + plan.tasks.length;
  }

  /** BR-C03. */
  private amountsLeftOut(plan: ChatPlan): number[] {
    if (this.cardCount(plan) === 0) return [];
    const notInTasks = this.phraseService.withoutCovered(
      plan.writtenAmounts,
      this.taskPlanService.amountsInCents(plan.tasks),
    );
    return this.expensePlanService.amountsLeftOut(plan.expenses, notInTasks);
  }
}
