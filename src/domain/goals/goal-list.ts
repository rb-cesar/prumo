import type { Transaction } from "../finance/transaction";
import type { Goal } from "./goal";
import { GoalProgress } from "./goal-progress";

export type GoalHorizon = "short" | "long";

/** Até esta quantidade de dias (3 meses) o prazo é curto; depois disso, longo (BR-M06). */
const LAST_DAY_OF_SHORT_HORIZON = 90;

/** As metas com o quanto já foi guardado em cada uma, e as escolhas feitas sobre elas. Imutável. */
export class GoalList {
  private readonly progresses: GoalProgress[];

  constructor(goals: Goal[], transactions: Transaction[]) {
    this.progresses = goals.map((goal) => new GoalProgress(goal, transactions));
  }

  get count(): number {
    return this.progresses.length;
  }

  /** BR-M08: a não concluída com o prazo mais próximo, mesmo vencida. */
  get nextToComplete(): GoalProgress | null {
    const open = this.progresses.filter((progress) => !progress.isCompleted);
    return this.byDueDate(open)[0] ?? null;
  }

  /** BR-M06: curto prazo, a não ser que só haja metas de longo prazo. */
  initialHorizon(today: string): GoalHorizon {
    const hasShort = this.ofHorizon("short", today).length > 0;
    const hasLong = this.ofHorizon("long", today).length > 0;
    return !hasShort && hasLong ? "long" : "short";
  }

  /** As metas daquele prazo, com o prazo mais próximo primeiro. */
  ofHorizon(horizon: GoalHorizon, today: string): GoalProgress[] {
    return this.byDueDate(
      this.progresses.filter((progress) => this.horizonOf(progress, today) === horizon),
    );
  }

  private byDueDate(progresses: readonly GoalProgress[]): GoalProgress[] {
    return [...progresses].sort((first, second) =>
      first.goal.dueDate.localeCompare(second.goal.dueDate),
    );
  }

  private horizonOf(progress: GoalProgress, today: string): GoalHorizon {
    return progress.daysLeft(today) <= LAST_DAY_OF_SHORT_HORIZON ? "short" : "long";
  }
}
