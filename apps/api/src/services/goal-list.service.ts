import { daysBetween } from "@prumo/shared/helpers/iso-date";
import type {
  Goal,
  GoalFocus,
  GoalHorizon,
  GoalListResponse,
  GoalResponse,
} from "@prumo/shared/schemas/goal.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import type { GoalProgressService } from "./goal-progress.service.ts";
import type { RequiredPaceService } from "./required-pace.service.ts";

/** Até esta quantidade de dias (3 meses) o prazo é curto; depois disso, longo (BR-M06). */
const LAST_DAY_OF_SHORT_HORIZON = 90;

/** A lista de metas de um dia, com as contas e as escolhas já feitas. */
export class GoalListService {
  private readonly goalProgressService: GoalProgressService;
  private readonly requiredPaceService: RequiredPaceService;

  constructor(goalProgressService: GoalProgressService, requiredPaceService: RequiredPaceService) {
    this.goalProgressService = goalProgressService;
    this.requiredPaceService = requiredPaceService;
  }

  listOf(
    goals: readonly Goal[],
    contributions: readonly Transaction[],
    today: string,
  ): GoalListResponse {
    const summaries = goals
      .map((goal) => this.summaryOf(goal, contributions, today))
      .sort((first, second) => this.compareByDueDate(first, second));
    return {
      today,
      initialHorizon: this.initialHorizonOf(summaries),
      focus: this.focusOf(summaries),
      goals: summaries,
    };
  }

  private summaryOf(
    goal: Goal,
    contributions: readonly Transaction[],
    today: string,
  ): GoalResponse {
    const progress = this.goalProgressService.of(goal, contributions);
    const daysLeft = daysBetween(today, goal.dueDate);
    return {
      id: goal.id,
      title: goal.title,
      targetInCents: goal.targetInCents,
      dueDate: goal.dueDate,
      savedInCents: progress.savedInCents,
      isCompleted: progress.isCompleted,
      ratio: progress.ratio,
      horizon: daysLeft <= LAST_DAY_OF_SHORT_HORIZON ? "short" : "long",
      daysLeft,
      pace: this.requiredPaceService.suggestionFor(progress.remainingInCents, daysLeft),
    };
  }

  /** BR-M06: o prazo mais próximo primeiro; no mesmo dia, pelo nome. */
  private compareByDueDate(first: GoalResponse, second: GoalResponse): number {
    return (
      first.dueDate.localeCompare(second.dueDate) ||
      first.title.localeCompare(second.title, "pt-BR")
    );
  }

  /** BR-M06: curto prazo, a não ser que só haja metas de longo prazo. */
  private initialHorizonOf(summaries: readonly GoalResponse[]): GoalHorizon {
    const onlyHasLong =
      summaries.length > 0 && summaries.every((summary) => summary.horizon === "long");
    return onlyHasLong ? "long" : "short";
  }

  /** BR-M08: a não concluída com o prazo mais próximo, mesmo vencida. Recebe a lista em ordem. */
  private focusOf(summaries: readonly GoalResponse[]): GoalFocus {
    if (summaries.length === 0) return { status: "no-goals" };
    const nearest = summaries.find((summary) => !summary.isCompleted);
    return nearest === undefined
      ? { status: "all-completed" }
      : { status: "in-focus", goal: nearest };
  }
}
