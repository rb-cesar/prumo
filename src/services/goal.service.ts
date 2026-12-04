import { Transaction } from "../domain/finance/transaction";
import { NotFoundError, ValidationError } from "../helpers/application-error";
import { daysBetween } from "../helpers/iso-date";
import type { Clock } from "../infra/clock";
import type { GoalRepository } from "../repositories/goal.repository";
import type { TransactionsRepository } from "../repositories/transactions";
import { type Goal, type NewGoalInput, newGoalSchema } from "../schemas/goal.schema";
import { ServiceBase } from "./_service.base";

/** Um aporte numa meta. O id do lançamento vem de quem pede. */
export type Contribution = { goalId: string; transactionId: string; amountInCents: number };

/** As metas guardadas e o que se faz com elas. É o único caminho para gravar uma meta. */
export class GoalService extends ServiceBase {
  private readonly goalRepository: GoalRepository;
  private readonly transactionsRepository: TransactionsRepository;
  private readonly clock: Clock;

  constructor(
    goalRepository: GoalRepository,
    transactionsRepository: TransactionsRepository,
    clock: Clock,
  ) {
    super();
    this.goalRepository = goalRepository;
    this.transactionsRepository = transactionsRepository;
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
    await this.transactionsRepository.saveTransaction(
      Transaction.create({
        id: transactionId,
        kind: "saving",
        amountInCents,
        date: this.clock.today(),
        description: `Aporte: ${goal.title}`,
        goalId,
      }),
    );
  }

  /** BR-M07: os aportes continuam nos lançamentos. */
  remove(goalId: string): Promise<void> {
    return this.goalRepository.remove(goalId);
  }
}
