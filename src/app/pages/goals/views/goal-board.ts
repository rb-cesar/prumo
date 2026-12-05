import type { Goal, GoalHorizon } from "../../../../schemas/goal.schema";
import type { Transaction } from "../../../../schemas/transaction.schema";
import { GoalListService } from "../../../../services/goal-list.service";
import { type GoalProgress, GoalProgressService } from "../../../../services/goal-progress.service";
import { RequiredPaceService } from "../../../../services/required-pace.service";
import { GoalProgressDisplay } from "../../../shared/goal-progress-display";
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
  private readonly goalListService = new GoalListService();
  private readonly goalProgressService = new GoalProgressService();
  private readonly requiredPaceService = new RequiredPaceService();
  private readonly progresses: GoalProgress[];
  private readonly today: string;

  constructor(goals: Goal[], transactions: Transaction[], today: string) {
    this.progresses = this.goalListService.progressesOf(goals, transactions);
    this.today = today;
  }

  get initialHorizon(): GoalHorizon {
    return this.goalListService.initialHorizon(this.progresses, this.today);
  }

  /** As metas da aba, com o prazo mais próximo primeiro. */
  toCardViews(horizon: GoalHorizon): GoalCardView[] {
    return this.goalListService
      .ofHorizon(this.progresses, horizon, this.today)
      .map((progress) => this.toCardView(progress));
  }

  private toCardView(progress: GoalProgress): GoalCardView {
    const display = new GoalProgressDisplay(progress);
    const pace = this.requiredPaceService.suggestionFor(
      progress.remainingInCents,
      this.goalProgressService.daysLeft(progress.goal, this.today),
    );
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
