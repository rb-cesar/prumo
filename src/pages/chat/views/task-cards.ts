import type { EvaluatedTaskCard, TaskCardProblem, TaskPlan } from "../../../domain/chat/task-plan";
import { Money } from "../../../domain/finance/money";
import { Cycle } from "../../../domain/tasks/cycle";
import type { MoneyDirection, TaskPriority } from "../../../domain/tasks/task";
import type { TaskScope } from "../../../domain/tasks/task-list";
import { TaskDue } from "../../../shared/tasks/task-due";
import { BacklogNote } from "./backlog-note";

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
    amountText: string;
    direction: MoneyDirection;
  };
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

/** Os cartões de tarefa do plano como a tela do Chat os mostra. */
export class TaskCards {
  private readonly plan: TaskPlan;

  constructor(plan: TaskPlan) {
    this.plan = plan;
  }

  toViews(today: string): TaskCardView[] {
    return this.plan.evaluatedCards(today).map((card) => this.toCardView(card, today));
  }

  private toCardView(card: EvaluatedTaskCard, today: string): TaskCardView {
    const cycleLabel = Cycle.containing(today).label;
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
        amountText: card.amountText,
        direction: card.direction,
      },
      detailText: dueText === null ? placementText : `${dueText} · ${placementText}`,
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
