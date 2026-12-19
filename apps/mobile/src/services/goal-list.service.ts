import type { Goal, GoalHorizon } from "../schemas/goal.schema";
import type { Transaction } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";
import { type GoalProgress, GoalProgressService } from "./goal-progress.service";
import { type PaceSuggestion, RequiredPaceService } from "./required-pace.service";

/** Até esta quantidade de dias (3 meses) o prazo é curto; depois disso, longo (BR-M06). */
const LAST_DAY_OF_SHORT_HORIZON = 90;

/** Uma meta com o que se sabe dela hoje: quanto falta de tempo e o ritmo para chegar. */
export type GoalSummary = GoalProgress & {
  /** Negativo se o prazo já venceu. */
  daysLeft: number;
  /** `null` quando já não falta nada. */
  pace: PaceSuggestion | null;
};

/** O quadro de metas de um dia: a aba mostrada e as metas dela. */
export type GoalBoard = { today: string; horizon: GoalHorizon; goals: GoalSummary[] };

/** A meta em foco (BR-M08), ou por que não há uma. */
export type GoalFocus =
  | { status: "no-goals" }
  | { status: "all-completed" }
  | { status: "in-focus"; goal: GoalSummary };

/** As escolhas feitas sobre as metas, cada uma com o quanto já foi guardado. */
export class GoalListService extends ServiceBase {
  private readonly goalProgressService: GoalProgressService;

  private readonly requiredPaceService: RequiredPaceService;

  constructor(
    goalProgressService = new GoalProgressService(),
    requiredPaceService = new RequiredPaceService(),
  ) {
    super();
    this.goalProgressService = goalProgressService;
    this.requiredPaceService = requiredPaceService;
  }

  /** A aba escolhida (ou a inicial, BR-M06) com as metas dela, o prazo mais próximo primeiro. */
  boardOf(
    goals: readonly Goal[],
    transactions: readonly Transaction[],
    today: string,
    chosenHorizon: GoalHorizon | null,
  ): GoalBoard {
    const progresses = this.progressesOf(goals, transactions);
    const horizon = chosenHorizon ?? this.initialHorizon(progresses, today);
    return {
      today,
      horizon,
      goals: this.ofHorizon(progresses, horizon, today).map((progress) =>
        this.summaryOf(progress, today),
      ),
    };
  }

  focusOf(goals: readonly Goal[], transactions: readonly Transaction[], today: string): GoalFocus {
    const progresses = this.progressesOf(goals, transactions);
    if (progresses.length === 0) return { status: "no-goals" };
    const nearest = this.nextToComplete(progresses);
    if (nearest === null) return { status: "all-completed" };
    return { status: "in-focus", goal: this.summaryOf(nearest, today) };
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

  private summaryOf(progress: GoalProgress, today: string): GoalSummary {
    const daysLeft = this.goalProgressService.daysLeft(progress.goal, today);
    const pace = this.requiredPaceService.suggestionFor(progress.remainingInCents, daysLeft);
    return { ...progress, daysLeft, pace };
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
