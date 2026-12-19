import { daysBetween } from "@prumo/shared/helpers/iso-date";
import { NotFoundError, ValidationError } from "../helpers/application-error";
import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import { type GoalRepository, SqliteGoalRepository } from "../repositories/goal.repository";
import { type Goal, type NewGoalInput, newGoalSchema } from "../schemas/goal.schema";
import { ServiceBase } from "./_service.base";
import { TransactionService } from "./transaction.service";

/** Um aporte numa meta. O id do lançamento vem de quem pede. */
export type Contribution = { goalId: string; transactionId: string; amountInCents: number };

/** As metas guardadas e o que se faz com elas. É o único caminho para gravar uma meta. */
export class GoalService extends ServiceBase {
  private readonly goalRepository: GoalRepository;
  private readonly transactionService: TransactionService;
  private readonly clock: Clock;

  constructor(
    goalRepository: GoalRepository = new SqliteGoalRepository(),
    transactionService: TransactionService = new TransactionService(),
    clock: Clock = new SystemClock(),
  ) {
    super();
    this.goalRepository = goalRepository;
    this.transactionService = transactionService;
    this.clock = clock;
  }

  list(): Promise<Goal[]> {
    return this.goalRepository.list();
  }

  /** BR-M01: o prazo é hoje ou depois; o valor inicial é opcional. */
  async create(input: NewGoalInput): Promise<Goal> {
    const goal = this.parse(newGoalSchema, input);
    if (daysBetween(this.clock.today(), goal.dueDate) < 0) {
      throw new ValidationError("due-date-in-past");
    }
    await this.goalRepository.save(goal);
    return goal;
  }

  /** BR-M03: o aporte é um lançamento de hoje, ligado à meta; sai do saldo em conta. */
  async contribute({ goalId, transactionId, amountInCents }: Contribution): Promise<void> {
    const goals = await this.goalRepository.list();
    const goal = goals.find((candidate) => candidate.id === goalId);
    if (goal === undefined) throw new NotFoundError("goal-not-found");
    await this.transactionService.createSaving({
      id: transactionId,
      amountInCents,
      description: `Aporte: ${goal.title}`,
      goalId,
    });
  }

  /** BR-M07: os aportes continuam nos lançamentos. */
  remove(goalId: string): Promise<void> {
    return this.goalRepository.remove(goalId);
  }
}
