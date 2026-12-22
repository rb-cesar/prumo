import type {
  CurrentCycleReviewResponse,
  SaveCycleReviewRequest,
} from "@prumo/shared/schemas/cycle.schema";
import type { Clock } from "../infra/clock.ts";
import type { CycleReviewRepository } from "../repositories/cycle-review.repository.ts";
import type { CycleService } from "./cycle.service.ts";

/** As revisões dos ciclos. É o único caminho para gravar uma. */
export class CycleReviewService {
  private readonly cycleReviewRepository: CycleReviewRepository;
  private readonly cycleService: CycleService;
  private readonly clock: Clock;

  constructor(
    cycleReviewRepository: CycleReviewRepository,
    cycleService: CycleService,
    clock: Clock,
  ) {
    this.cycleReviewRepository = cycleReviewRepository;
    this.cycleService = cycleService;
    this.clock = clock;
  }

  async current(): Promise<CurrentCycleReviewResponse> {
    const { start } = this.cycleService.containing(this.clock.today());
    const reviews = await this.cycleReviewRepository.list();
    return { review: reviews.find((review) => review.cycleStart === start) ?? null };
  }

  /** BR-H06: revisa o ciclo de hoje. */
  async saveCurrent(answers: SaveCycleReviewRequest): Promise<void> {
    const today = this.clock.today();
    await this.cycleReviewRepository.save({
      ...answers,
      cycleStart: this.cycleService.containing(today).start,
      savedOn: today,
    });
  }
}
