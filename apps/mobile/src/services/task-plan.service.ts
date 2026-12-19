import { Money } from "@prumo/shared/helpers/money";
import { ValidationError } from "../helpers/application-error";
import {
  newTaskSchema,
  type Task,
  type TaskMoney,
  type TaskPriority,
  type TaskRefusal,
  type TaskScope,
} from "../schemas/task.schema";
import type {
  DraftedTask,
  TaskCard,
  TaskCardChange,
  TaskCardProblem,
  TaskPlan,
} from "../schemas/task-plan.schema";
import { ServiceBase } from "./_service.base";
import { AgendaService } from "./agenda.service";
import { CycleService } from "./cycle.service";
import { DueMomentService } from "./due-moment.service";

/** Um cartão já conferido: o estado dele, o problema se houver, e a tarefa que ele vai gravar. */
export type EvaluatedTaskCard = TaskCard & {
  problem: TaskCardProblem | null;
  /** `null` enquanto houver problema. */
  task: Task | null;
  /** O prazo faz a tarefa aparecer em Hoje, mesmo no backlog. */
  isDueSoon: boolean;
  /** "29 nov a 5 dez": o ciclo em que a tarefa entra se for para o ciclo. */
  cycleLabel: string;
};

/** O que vira tarefa quando a pessoa confirma. */
export type ConfirmedTask = {
  id: string;
  title: string;
  priority: TaskPriority;
  dueDate: string | null;
  dueTime: string | null;
  placement: TaskScope;
  done: boolean;
  money: TaskMoney | null;
};

function amountTextOf(amountInCents: number | null): string {
  return amountInCents === null ? "" : (amountInCents / 100).toFixed(2).replace(".", ",");
}

/** O que se faz com os cartões de tarefa em conferência. Cada mudança devolve outro plano. */
export class TaskPlanService extends ServiceBase {
  private readonly cycleService: CycleService;
  private readonly dueMomentService: DueMomentService;
  private readonly agendaService: AgendaService;

  constructor(
    cycleService = new CycleService(),
    dueMomentService = new DueMomentService(cycleService),
    agendaService = new AgendaService(),
  ) {
    super();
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
      return { ...card, isMarked: this.evaluate(card, today).problem === null };
    });
    return [...plan, ...newCards];
  }

  /** Marcar não grava nada. Um cartão com problema não pode ser marcado. */
  toggle(plan: TaskPlan, cardId: string, today: string): TaskPlan {
    return plan.map((card) => {
      if (card.id !== cardId) return card;
      if (!card.isMarked && this.evaluate(card, today).problem !== null) return card;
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
      const wasBlocked = this.evaluate(card, today).problem !== null;
      const edited = { ...card, ...change };
      const changed: TaskCard = {
        ...edited,
        dueTime: edited.dueDate === "" ? "" : edited.dueTime,
        placement: edited.isDone ? "cycle" : edited.placement,
      };
      const hasProblem = this.evaluate(changed, today).problem !== null;
      if (hasProblem) return { ...changed, isMarked: false };
      return wasBlocked ? { ...changed, isMarked: true } : changed;
    });
  }

  evaluatedCards(plan: TaskPlan, today: string): EvaluatedTaskCard[] {
    return plan.map((card) => this.evaluate(card, today));
  }

  /** Os valores dos cartões, para o chat saber que o valor dito da frase está coberto (BR-C03). */
  amountsInCents(plan: TaskPlan): number[] {
    return plan.flatMap((card) => {
      const cents = Money.parse(card.amountText)?.cents ?? 0;
      return cents > 0 ? [cents] : [];
    });
  }

  /** Só os marcados; o resto é descartado. */
  confirmedTasks(plan: TaskPlan, today: string): ConfirmedTask[] {
    return this.evaluatedCards(plan, today).flatMap(
      ({ task, placement, priority, isDone, isMarked }) => {
        if (task === null || !isMarked) return [];
        return [
          {
            id: task.id,
            title: task.title,
            priority,
            dueDate: task.dueDate,
            dueTime: task.dueTime,
            placement: isDone ? ("cycle" as const) : placement,
            done: isDone,
            money: task.money,
          },
        ];
      },
    );
  }

  /** Confere o cartão com as mesmas regras do formulário: quem diz o que vale é o schema da tarefa. */
  private evaluate(card: TaskCard, today: string): EvaluatedTaskCard {
    const dueDate = card.dueDate === "" ? null : card.dueDate;
    const checked = {
      ...card,
      isDueSoon: this.agendaService.isDueSoon(dueDate, today),
      cycleLabel: this.cycleService.containing(today).label,
    };
    const wantsMoney = card.amountText.trim() !== "";
    const amountInCents = wantsMoney ? (Money.parse(card.amountText)?.cents ?? 0) : null;
    if (amountInCents !== null && amountInCents <= 0) {
      return { ...checked, problem: "amount-not-a-number", task: null };
    }
    try {
      const task = this.parse(newTaskSchema, {
        id: card.id,
        title: card.title,
        priority: card.priority,
        dueDate,
        dueTime: card.dueTime === "" ? null : card.dueTime,
        cycleStart:
          card.placement === "cycle" || card.isDone
            ? this.cycleService.containing(today).start
            : null,
        stage: card.isDone ? "done" : "todo",
        doneDate: card.isDone ? today : null,
        money:
          amountInCents === null
            ? null
            : { amountInCents, direction: card.direction, envelopeId: null },
      });
      return { ...checked, problem: null, task };
    } catch (error) {
      if (error instanceof ValidationError) {
        return { ...checked, problem: error.reason as TaskRefusal, task: null };
      }
      throw error;
    }
  }
}
