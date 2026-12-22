import { type CycleReview, cycleReviewSchema } from "@prumo/shared/schemas/cycle.schema";
import { type CycleReviewModel, cycleReviewModel } from "../models/cycle-review.model.ts";

/** Converte a revisão da tabela para o código, e o contrário, conferindo o resultado. */
export class CycleReviewMapper {
  fromDatabase(model: CycleReviewModel): CycleReview {
    return cycleReviewSchema.parse({
      cycleStart: model.cycle_start,
      worked: model.worked,
      hindered: model.hindered,
      changeNext: model.change_next,
      savedOn: model.saved_on,
    });
  }

  toDatabase(review: CycleReview): CycleReviewModel {
    return cycleReviewModel.parse({
      cycle_start: review.cycleStart,
      worked: review.worked,
      hindered: review.hindered,
      change_next: review.changeNext,
      saved_on: review.savedOn,
    });
  }
}
