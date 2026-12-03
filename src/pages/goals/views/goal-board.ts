import type { Transaction } from "../../../domain/finance/transaction";
import type { Goal } from "../../../domain/goals/goal";
import { type GoalHorizon, GoalList } from "../../../domain/goals/goal-list";
import type { GoalProgress } from "../../../domain/goals/goal-progress";
import { RequiredPace } from "../../../domain/goals/required-pace";
import { GoalProgressDisplay } from "../../../shared/views/goal-progress-display";
import { PaceText } from "./required-pace-text";

/** O que a tela desenha de uma meta. */
export type GoalCardView = {
  id: string;
  title: string;
  /** "até qua, 18 nov · faltam 5 dias". */
  dueText: string;
  /** "37%". */
  percentText: string;
  /** De 0 a 1, para a barra. */
  ratio: number;
  isCompleted: boolean;
  /** "R$ 1.800,00 de R$ 5.000,00". */
  savedText: string;
  /** "R$ 70 por semana"; `null` quando a meta já está concluída. */
  paceText: string | null;
};

/** O que a tela de metas mostra: a aba que abre e os cartões de cada uma. Imutável. */
export class GoalBoard {
  private readonly goals: GoalList;
  private readonly today: string;

  constructor(goals: Goal[], transactions: Transaction[], today: string) {
    this.goals = new GoalList(goals, transactions);
    this.today = today;
  }

  get initialHorizon(): GoalHorizon {
    return this.goals.initialHorizon(this.today);
  }

  /** As metas da aba, com o prazo mais próximo primeiro. */
  toCardViews(horizon: GoalHorizon): GoalCardView[] {
    return this.goals.ofHorizon(horizon, this.today).map((progress) => this.toCardView(progress));
  }

  private toCardView(progress: GoalProgress): GoalCardView {
    const display = new GoalProgressDisplay(progress);
    const pace = new RequiredPace(progress.remainingInCents, progress.daysLeft(this.today));
    return {
      id: progress.goal.id,
      title: progress.goal.title,
      dueText: display.dueText(this.today),
      percentText: display.percentText,
      ratio: progress.ratio,
      isCompleted: progress.isCompleted,
      savedText: display.savedText,
      paceText: new PaceText(pace).toText(),
    };
  }
}
