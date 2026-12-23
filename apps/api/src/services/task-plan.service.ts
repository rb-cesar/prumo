import { Money } from "@prumo/shared/helpers/money";
import type {
  EvaluatedTaskCard,
  TaskCard,
  TaskCardChange,
  TaskCardProblem,
  TaskPlan,
} from "@prumo/shared/schemas/chat.schema";
import { type CreateTaskRequest, createTaskRequestSchema } from "@prumo/shared/schemas/task.schema";
import type { ReviewedTask } from "../schemas/chat-request.schema.ts";
import type { PlanDraft } from "../schemas/plan-draft.schema.ts";
import type { DueMomentService } from "./due-moment.service.ts";

/** Uma tarefa como veio do motor, já com o id que ela vai ter. */
export type DraftedTask = Omit<
  Extract<PlanDraft["items"][number], { action: "createTask" }>,
  "action"
> & { id: string };

function amountTextOf(amountInCents: number | null): string {
  return amountInCents === null ? "" : (amountInCents / 100).toFixed(2).replace(".", ",");
}

export class TaskPlanService {
  private readonly dueMomentService: DueMomentService;

  constructor(dueMomentService: DueMomentService) {
    this.dueMomentService = dueMomentService;
  }

  markedCount(plan: TaskPlan): number {
    return plan.filter((card) => card.isMarked).length;
  }

  /**
   * Acrescenta as tarefas de uma frase. O prazo vem dos números da IA. O cartão que está em
   * ordem nasce marcado: marcar é "incluir ao confirmar".
   */
  add(plan: TaskPlan, drafted: readonly DraftedTask[], today: string): TaskPlan {
    const newCards = drafted.map((task): TaskCard => {
      const moment = this.dueMomentService.of({ days: task.days, time: task.time }, today);
      const card: TaskCard = {
        id: task.id,
        sourceText: task.sourceText.trim(),
        title: task.title.trim() || task.sourceText.trim(),
        dueDate: moment.dueDate ?? "",
        dueTime: moment.dueTime ?? "",
        priority: "medium",
        isDone: task.done,
        amountText: amountTextOf(task.amountInCents),
        direction: task.direction ?? "expense",
        isMarked: false,
      };
      return { ...card, isMarked: this.evaluate(card, today).card.problem === null };
    });
    return [...plan, ...newCards];
  }

  /** Marcar não grava nada. Um cartão com problema não pode ser marcado. */
  toggle(plan: TaskPlan, cardId: string, today: string): TaskPlan {
    return plan.map((card) => {
      if (card.id !== cardId) return card;
      if (!card.isMarked && this.evaluate(card, today).card.problem !== null) return card;
      return { ...card, isMarked: !card.isMarked };
    });
  }

  /**
   * Ajustar um cartão refaz a conferência. Quem ganha um problema perde a marca; quem resolve um
   * problema ganha a marca. Sem prazo não há horário, como no formulário.
   */
  change(plan: TaskPlan, cardId: string, change: TaskCardChange, today: string): TaskPlan {
    return plan.map((card) => {
      if (card.id !== cardId) return card;
      const wasBlocked = this.evaluate(card, today).card.problem !== null;
      const edited = { ...card, ...change };
      const changed: TaskCard = {
        ...edited,
        dueTime: edited.dueDate === "" ? "" : edited.dueTime,
      };
      const hasProblem = this.evaluate(changed, today).card.problem !== null;
      if (hasProblem) return { ...changed, isMarked: false };
      return wasBlocked ? { ...changed, isMarked: true } : changed;
    });
  }

  evaluatedCards(plan: TaskPlan, today: string): EvaluatedTaskCard[] {
    return plan.map((card) => this.evaluate(card, today).card);
  }

  /** Como os cartões indicados estão agora, na ordem pedida, marcados ou não. */
  reviewedCards(plan: TaskPlan, cardIds: readonly string[]): ReviewedTask[] {
    return cardIds.flatMap((cardId) => {
      const card = plan.find((candidate) => candidate.id === cardId);
      if (card === undefined) return [];
      const { title, dueDate, dueTime, direction, isDone, isMarked } = card;
      const cents = Money.parse(card.amountText)?.cents ?? 0;
      return [
        {
          title: title.trim(),
          dueDate,
          dueTime,
          amountInCents: cents > 0 ? cents : null,
          direction,
          isDone,
          wasMarked: isMarked,
        },
      ];
    });
  }

  /** Os valores dos cartões, para saber que o valor dito na frase está coberto (BR-C03). */
  amountsInCents(plan: TaskPlan): number[] {
    return plan.flatMap((card) => {
      const cents = Money.parse(card.amountText)?.cents ?? 0;
      return cents > 0 ? [cents] : [];
    });
  }

  /** Só os marcados, como o pedido de criar uma tarefa. */
  confirmedTasks(plan: TaskPlan, today: string): CreateTaskRequest[] {
    return plan.flatMap((card) => {
      const { request } = this.evaluate(card, today);
      return card.isMarked && request !== null ? [request] : [];
    });
  }

  /** As mesmas regras do formulário: quem diz o que vale é o schema da tarefa. */
  private evaluate(
    card: TaskCard,
    today: string,
  ): { card: EvaluatedTaskCard; request: CreateTaskRequest | null } {
    const dueDate = card.dueDate === "" ? null : card.dueDate;
    const refused = (problem: TaskCardProblem) => ({
      card: { ...card, problem, amountInCents: null },
      request: null,
    });

    const wantsMoney = card.amountText.trim() !== "";
    const amountInCents = wantsMoney ? (Money.parse(card.amountText)?.cents ?? 0) : null;
    if (amountInCents !== null && amountInCents <= 0) return refused("amount-not-a-number");

    const parsed = createTaskRequestSchema.safeParse({
      id: card.id,
      title: card.title,
      priority: card.priority,
      dueDate,
      dueTime: card.dueTime === "" ? null : card.dueTime,
      closedDate: card.isDone ? today : null,
      money:
        amountInCents === null
          ? null
          : { amountInCents, direction: card.direction, envelopeId: null },
    });
    if (!parsed.success) return refused(parsed.error.issues[0]?.message as TaskCardProblem);
    return { card: { ...card, problem: null, amountInCents }, request: parsed.data };
  }
}
