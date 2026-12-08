import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import {
  type CycleReviewRepository,
  SqliteCycleReviewRepository,
} from "../repositories/cycle-review.repository";
import { type CycleReview, newCycleReviewSchema } from "../schemas/cycle-review.schema";
import { ServiceBase } from "./_service.base";
import { CycleService } from "./cycle.service";

/** O que a pessoa responde ao revisar o ciclo. */
export type ReviewAnswers = { worked: string; hindered: string; changeNext: string };

/** As revisões dos ciclos. É o único caminho para gravar uma. */
export class CycleReviewService extends ServiceBase {
  private readonly cycleReviewRepository: CycleReviewRepository;
  private readonly clock: Clock;
  private readonly cycleService: CycleService;

  constructor(
    cycleReviewRepository: CycleReviewRepository = new SqliteCycleReviewRepository(),
    clock: Clock = new SystemClock(),
    cycleService = new CycleService(),
  ) {
    super();
    this.cycleReviewRepository = cycleReviewRepository;
    this.clock = clock;
    this.cycleService = cycleService;
  }

  list(): Promise<CycleReview[]> {
    return this.cycleReviewRepository.list();
  }

  /** BR-H06: o ciclo de hoje já tem revisão salva. */
  hasReviewOfCycle(reviews: readonly CycleReview[], today: string): boolean {
    const { start } = this.cycleService.containing(today);
    return reviews.some((review) => review.cycleStart === start);
  }

  /** BR-H06: revisa o ciclo de hoje; pelo menos uma resposta, e as em branco viram "—". */
  async save(answers: ReviewAnswers): Promise<CycleReview> {
    const today = this.clock.today();
    const review = this.parse(newCycleReviewSchema, {
      ...answers,
      cycleStart: this.cycleService.containing(today).start,
      savedOn: today,
    });
    await this.cycleReviewRepository.save(review);
    return review;
  }
}
