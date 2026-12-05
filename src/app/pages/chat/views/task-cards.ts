import { Money } from "../../../../helpers/money";
import type { MoneyDirection, TaskPriority, TaskScope } from "../../../../schemas/task.schema";
import type { TaskCardProblem, TaskPlan } from "../../../../schemas/task-plan.schema";
import { CycleService } from "../../../../services/cycle.service";
import { type EvaluatedTaskCard, TaskPlanService } from "../../../../services/task-plan.service";
import { TaskDue } from "../../../shared/task-due";
import { BacklogNote } from "./backlog-note";

const cycleService = new CycleService();
const taskPlanService = new TaskPlanService(cycleService);

export type TaskCardView = {
  id: string;
  /** O título, ou "Tarefa" enquanto não há um. */
  title: string;
  /** O que a pessoa disse, quando o título é outro; senão `null`. */
  sourceText: string | null;
  /** Os campos como estão, para os controles do cartão. */
  fields: {
    title: string;
    dueDate: string;
    dueTime: string;
    priority: TaskPriority;
    placement: TaskScope;
    isDone: boolean;
    amountText: string;
    direction: MoneyDirection;
  };
  /** Já feita: grava concluída. */
  isDone: boolean;
  /** "Hoje · 20:30 · Backlog" */
  detailText: string;
  /** "R$ 120,00", ou `null` quando a tarefa não tem valor. */
  formattedAmount: string | null;
  isMarked: boolean;
  isBlocked: boolean;
  /** "Falta resolver: escreva o que precisa ser feito." */
  blockingText: string | null;
  /** A nota informativa do backlog. Não bloqueia nem desmarca. */
  backlogNoteText: string | null;
  /** "29 nov a 5 dez": o ciclo em que a tarefa entra se for para o ciclo. */
  cycleLabel: string;
};

const PROBLEM_TEXTS: Partial<Record<TaskCardProblem, string>> = {
  "title-required": "escreva o que precisa ser feito",
  "invalid-amount": "o valor não parece certo",
  "amount-not-a-number": "o valor não parece certo",
  "invalid-date": "a data não parece certa",
  "invalid-time": "o horário não parece certo",
  "time-needs-due-date": "escolha um prazo para usar o horário",
};

/** "Hoje · 20:30 · Backlog". Já feita: "Já feita · Ontem · Ciclo 29 nov a 5 dez". */
function detailTextOf(isDone: boolean, dueText: string | null, placementText: string): string {
  const parts = [isDone ? "Já feita" : null, dueText, placementText];
  return parts.filter((part) => part !== null).join(" · ");
}

/** Os cartões de tarefa do plano como a tela do Chat os mostra. */
export class TaskCards {
  private readonly plan: TaskPlan;

  constructor(plan: TaskPlan) {
    this.plan = plan;
  }

  toViews(today: string): TaskCardView[] {
    return taskPlanService
      .evaluatedCards(this.plan, today)
      .map((card) => this.toCardView(card, today));
  }

  private toCardView(card: EvaluatedTaskCard, today: string): TaskCardView {
    const cycleLabel = cycleService.containing(today).label;
    const placementText = card.placement === "cycle" ? `Ciclo ${cycleLabel}` : "Backlog";
    const dueText =
      card.task === null ? null : (new TaskDue(card.task).toText(today) ?? "Sem prazo");
    const amountInCents = card.task?.money?.amountInCents ?? null;
    const problemText = card.problem === null ? null : PROBLEM_TEXTS[card.problem];

    return {
      id: card.id,
      title: card.title.trim() === "" ? "Tarefa" : card.title.trim(),
      sourceText: card.sourceText === card.title.trim() ? null : card.sourceText,
      fields: {
        title: card.title,
        dueDate: card.dueDate,
        dueTime: card.dueTime,
        priority: card.priority,
        placement: card.placement,
        isDone: card.isDone,
        amountText: card.amountText,
        direction: card.direction,
      },
      isDone: card.isDone,
      detailText: detailTextOf(card.isDone, dueText, placementText),
      formattedAmount: amountInCents === null ? null : Money.ofCents(amountInCents).format(),
      isMarked: card.isMarked,
      isBlocked: card.problem !== null,
      blockingText:
        card.problem === null ? null : `Falta resolver: ${problemText ?? "confira os campos"}.`,
      backlogNoteText: new BacklogNote(
        { placement: card.placement, dueDate: card.dueDate === "" ? null : card.dueDate },
        today,
      ).text,
      cycleLabel,
    };
  }
}
