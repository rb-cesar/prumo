import type { Goal, GoalListResponse, GoalRefusal } from "@prumo/shared/schemas/goal.schema";
import { NotFoundError, ValidationError } from "../helpers/application-error.ts";
import type { Clock } from "../infra/clock.ts";
import type { GoalRepository } from "../repositories/goal.repository.ts";
import type { TransactionRepository } from "../repositories/transaction.repository.ts";
import type { GoalListService } from "./goal-list.service.ts";

/** Um aporte numa meta. */
export type Contribution = { goalId: string; transactionId: string; amountInCents: number };

/** As metas guardadas e o que se faz com elas. É o único caminho para gravar uma meta. */
export class GoalService {
  private readonly goalRepository: GoalRepository;
  private readonly transactionRepository: TransactionRepository;
  private readonly goalListService: GoalListService;
  private readonly clock: Clock;

  constructor(
    goalRepository: GoalRepository,
    transactionRepository: TransactionRepository,
    goalListService: GoalListService,
    clock: Clock,
  ) {
    this.goalRepository = goalRepository;
    this.transactionRepository = transactionRepository;
    this.goalListService = goalListService;
    this.clock = clock;
  }

  async list(): Promise<GoalListResponse> {
    const [goals, contributions] = await Promise.all([
      this.goalRepository.list(),
      this.transactionRepository.listContributions(),
    ]);
    return this.goalListService.listOf(goals, contributions, this.clock.today());
  }

  /** BR-M01: o prazo é hoje ou depois. */
  async create(goal: Goal): Promise<void> {
    if (goal.dueDate < this.clock.today()) {
      throw new ValidationError<GoalRefusal>("due-date-in-past");
    }
    await this.goalRepository.save(goal);
  }

  /** BR-M03: o aporte é um lançamento de hoje, ligado à meta; sai do saldo em conta. */
  async contribute({ goalId, transactionId, amountInCents }: Contribution): Promise<void> {
    const goal = await this.goalRepository.findById(goalId);
    if (goal === null) throw new NotFoundError<GoalRefusal>("goal-not-found");
    await this.transactionRepository.save({
      id: transactionId,
      kind: "saving",
      description: `Aporte: ${goal.title}`,
      amountInCents,
      date: this.clock.today(),
      envelopeId: null,
      goalId,
      taskId: null,
    });
  }

  /** BR-M07: os aportes continuam nos lançamentos. */
  remove(goalId: string): Promise<void> {
    return this.goalRepository.remove(goalId);
  }
}
