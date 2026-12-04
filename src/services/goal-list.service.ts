import type { Goal, GoalHorizon } from "../schemas/goal.schema";
import type { Transaction } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";
import { type GoalProgress, GoalProgressService } from "./goal-progress.service";

/** Até esta quantidade de dias (3 meses) o prazo é curto; depois disso, longo (BR-M06). */
const LAST_DAY_OF_SHORT_HORIZON = 90;

/** As escolhas feitas sobre as metas, cada uma com o quanto já foi guardado. */
export class GoalListService extends ServiceBase {
  private readonly goalProgressService: GoalProgressService;

  constructor(goalProgressService = new GoalProgressService()) {
    super();
    this.goalProgressService = goalProgressService;
  }

  progressesOf(goals: readonly Goal[], transactions: readonly Transaction[]): GoalProgress[] {
    return goals.map((goal) => this.goalProgressService.of(goal, transactions));
  }

  /** BR-M08: a não concluída com o prazo mais próximo, mesmo vencida. */
  nextToComplete(progresses: readonly GoalProgress[]): GoalProgress | null {
    const open = progresses.filter((progress) => !progress.isCompleted);
    return this.byDueDate(open)[0] ?? null;
  }

  /** BR-M06: curto prazo, a não ser que só haja metas de longo prazo. */
  initialHorizon(progresses: readonly GoalProgress[], today: string): GoalHorizon {
    const hasShort = this.ofHorizon(progresses, "short", today).length > 0;
    const hasLong = this.ofHorizon(progresses, "long", today).length > 0;
    return !hasShort && hasLong ? "long" : "short";
  }

  /** As metas daquele prazo, com o prazo mais próximo primeiro. */
  ofHorizon(
    progresses: readonly GoalProgress[],
    horizon: GoalHorizon,
    today: string,
  ): GoalProgress[] {
    return this.byDueDate(
      progresses.filter((progress) => this.horizonOf(progress, today) === horizon),
    );
  }

  private byDueDate(progresses: readonly GoalProgress[]): GoalProgress[] {
    return [...progresses].sort((first, second) =>
      first.goal.dueDate.localeCompare(second.goal.dueDate),
    );
  }

  private horizonOf(progress: GoalProgress, today: string): GoalHorizon {
    const daysLeft = this.goalProgressService.daysLeft(progress.goal, today);
    return daysLeft <= LAST_DAY_OF_SHORT_HORIZON ? "short" : "long";
  }
}
