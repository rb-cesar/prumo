/** As tarefas que a pessoa confere no chat antes de gravar. Mesmos campos do formulário "Nova tarefa". */

import { ValidationError } from "../../helpers/application-error";
import { Money } from "../../helpers/money";
import { parseWith } from "../../schemas/_schema.base";
import {
  type MoneyDirection,
  newTaskSchema,
  type Task,
  type TaskMoney,
  type TaskPriority,
  type TaskRefusal,
  type TaskScope,
} from "../../schemas/task.schema";
import { CycleService } from "../../services/cycle.service";
import { DueMomentService } from "../../services/due-moment.service";

const cycleService = new CycleService();
const dueMomentService = new DueMomentService(cycleService);

/** Uma tarefa como veio do motor, já com o id que ela vai ter. */
export type DraftedTask = {
  id: string;
  /** O pedaço da frase que virou esta tarefa. */
  sourceText: string;
  /** O título curto escrito pela IA. Vazio: o título é o próprio pedaço da frase. */
  title: string;
  /** Dias a partir de hoje (0 é hoje, negativo é passado). `null`: a pessoa não disse. */
  days: number | null;
  /** `HH:MM` em 24 horas. `null`: a pessoa não disse. */
  time: string | null;
  /** A pessoa disse que já fez: a tarefa nasce concluída. */
  done: boolean;
  amountInCents: number | null;
  direction: MoneyDirection | null;
};

/** O que impede o cartão de ser marcado: uma regra de tarefa, ou um valor que não é número. */
export type TaskCardProblem = TaskRefusal | "amount-not-a-number";

type TaskCard = {
  id: string;
  /** O que a pessoa disse, para o cartão mostrar de onde veio o título. Não se edita. */
  sourceText: string;
  title: string;
  /** `AAAA-MM-DD`, ou vazio se não há prazo. Como está no campo. */
  dueDate: string;
  /** `HH:MM`, ou vazio. Como está no campo. */
  dueTime: string;
  priority: TaskPriority;
  placement: TaskScope;
  /** Já feita: grava concluída, hoje, no ciclo atual. */
  isDone: boolean;
  /** Como está no campo; o valor em centavos sai daqui. */
  amountText: string;
  direction: MoneyDirection;
  isMarked: boolean;
};

export type TaskCardChange = Partial<Omit<TaskCard, "id" | "sourceText" | "isMarked">>;

/** Um cartão já conferido: o estado dele, o problema se houver, e a tarefa que ele vai gravar. */
export type EvaluatedTaskCard = TaskCard & {
  problem: TaskCardProblem | null;
  /** `null` enquanto houver problema. */
  task: Task | null;
};

/** O que vai para o service quando a pessoa confirma. */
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

/** Confere o cartão com as mesmas regras do formulário: quem diz o que vale é o schema da tarefa. */
function evaluate(card: TaskCard, today: string): EvaluatedTaskCard {
  const wantsMoney = card.amountText.trim() !== "";
  const amountInCents = wantsMoney ? (Money.parse(card.amountText)?.cents ?? 0) : null;
  if (amountInCents !== null && amountInCents <= 0) {
    return { ...card, problem: "amount-not-a-number", task: null };
  }
  try {
    const task = parseWith(newTaskSchema, {
      id: card.id,
      title: card.title,
      priority: card.priority,
      dueDate: card.dueDate === "" ? null : card.dueDate,
      dueTime: card.dueTime === "" ? null : card.dueTime,
      cycleStart:
        card.placement === "cycle" || card.isDone ? cycleService.containing(today).start : null,
      stage: card.isDone ? "done" : "todo",
      doneDate: card.isDone ? today : null,
      money:
        amountInCents === null
          ? null
          : { amountInCents, direction: card.direction, envelopeId: null },
    });
    return { ...card, problem: null, task };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { ...card, problem: error.reason as TaskRefusal, task: null };
    }
    throw error;
  }
}

/** Plano imutável: cada mudança devolve outro. */
export class TaskPlan {
  private readonly cards: readonly TaskCard[];

  private constructor(cards: readonly TaskCard[]) {
    this.cards = cards;
  }

  static empty(): TaskPlan {
    return new TaskPlan([]);
  }

  get size(): number {
    return this.cards.length;
  }

  get markedCount(): number {
    return this.cards.filter((card) => card.isMarked).length;
  }

  /**
   * Acrescenta as tarefas de uma frase. O prazo vem dos números da IA, e o lugar (ciclo ou backlog)
   * vem do prazo. O cartão que está em ordem nasce marcado: marcar é "incluir ao confirmar".
   */
  add(drafted: readonly DraftedTask[], today: string): TaskPlan {
    const newCards = drafted.map((task): TaskCard => {
      const moment = dueMomentService.of({ days: task.days, time: task.time }, today);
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
      return { ...card, isMarked: evaluate(card, today).problem === null };
    });
    return new TaskPlan([...this.cards, ...newCards]);
  }

  /** Marcar não grava nada. Um cartão com problema não pode ser marcado. */
  toggle(cardId: string, today: string): TaskPlan {
    return new TaskPlan(
      this.cards.map((card) => {
        if (card.id !== cardId) return card;
        if (!card.isMarked && evaluate(card, today).problem !== null) return card;
        return { ...card, isMarked: !card.isMarked };
      }),
    );
  }

  /**
   * Ajustar um cartão refaz a conferência. Quem ganha um problema perde a marca; quem resolve um
   * problema ganha a marca. Sem prazo não há horário, como no formulário.
   */
  change(cardId: string, change: TaskCardChange, today: string): TaskPlan {
    return new TaskPlan(
      this.cards.map((card) => {
        if (card.id !== cardId) return card;
        const wasBlocked = evaluate(card, today).problem !== null;
        const changed: TaskCard = { ...card, ...change };
        if (changed.dueDate === "") changed.dueTime = "";
        if (changed.isDone) changed.placement = "cycle";
        const hasProblem = evaluate(changed, today).problem !== null;
        if (hasProblem) return { ...changed, isMarked: false };
        return wasBlocked ? { ...changed, isMarked: true } : changed;
      }),
    );
  }

  evaluatedCards(today: string): EvaluatedTaskCard[] {
    return this.cards.map((card) => evaluate(card, today));
  }

  /** Os valores dos cartões, para o chat saber que o valor dito da frase está coberto (BR-C03). */
  amountsInCents(): number[] {
    return this.cards.flatMap((card) => {
      const cents = Money.parse(card.amountText)?.cents ?? 0;
      return cents > 0 ? [cents] : [];
    });
  }

  /** Só os marcados; o resto é descartado. */
  confirmedTasks(today: string): ConfirmedTask[] {
    return this.evaluatedCards(today).flatMap(({ task, placement, priority, isDone }) => {
      if (task === null || !this.isMarked(task.id)) return [];
      return [
        {
          id: task.id,
          title: task.title,
          priority,
          dueDate: task.dueDate,
          dueTime: task.dueTime,
          placement: isDone ? "cycle" : placement,
          done: isDone,
          money: task.money,
        },
      ];
    });
  }

  private isMarked(cardId: string): boolean {
    return this.cards.some((card) => card.id === cardId && card.isMarked);
  }
}
