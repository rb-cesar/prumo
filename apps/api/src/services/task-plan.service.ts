import { Money } from "@prumo/shared/helpers/money";
import type {
  EvaluatedTaskCard,
  TaskCard,
  TaskCardChange,
  TaskCardProblem,
  TaskPlan,
} from "@prumo/shared/schemas/chat.schema";
import { type CreateTaskRequest, createTaskRequestSchema } from "@prumo/shared/schemas/task.schema";
import type { PlanDraft } from "../schemas/plan-draft.schema.ts";
import type { AgendaService } from "./agenda.service.ts";
import type { CycleService } from "./cycle.service.ts";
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
  private readonly cycleService: CycleService;
  private readonly dueMomentService: DueMomentService;
  private readonly agendaService: AgendaService;

  constructor(
    cycleService: CycleService,
    dueMomentService: DueMomentService,
    agendaService: AgendaService,
  ) {
    this.cycleService = cycleService;
    this.dueMomentService = dueMomentService;
    this.agendaService = agendaService;
  }

  markedCount(plan: TaskPlan): number {
    return plan.filter((card) => card.isMarked).length;
  }

  /**
   * Acrescenta as tarefas de uma frase. O prazo vem dos números da IA, e o lugar (ciclo ou backlog)
   * vem do prazo. O cartão que está em ordem nasce marcado: marcar é "incluir ao confirmar".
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
        placement: task.done ? "cycle" : moment.placement,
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
        placement: edited.isDone ? "cycle" : edited.placement,
      };
      const hasProblem = this.evaluate(changed, today).card.problem !== null;
      if (hasProblem) return { ...changed, isMarked: false };
      return wasBlocked ? { ...changed, isMarked: true } : changed;
    });
  }

  evaluatedCards(plan: TaskPlan, today: string): EvaluatedTaskCard[] {
    return plan.map((card) => this.evaluate(card, today).card);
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
    const checked = {
      ...card,
      isDueSoon: this.agendaService.isDueSoon(dueDate, today),
      cycleLabel: this.cycleService.labelOf(this.cycleService.containing(today)),
    };
    const refused = (problem: TaskCardProblem) => ({
      card: { ...checked, problem, amountInCents: null },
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
      placement: card.isDone ? "cycle" : card.placement,
      done: card.isDone,
      money:
        amountInCents === null
          ? null
          : { amountInCents, direction: card.direction, envelopeId: null },
    });
    if (!parsed.success) return refused(parsed.error.issues[0]?.message as TaskCardProblem);
    return { card: { ...checked, problem: null, amountInCents }, request: parsed.data };
  }
}
