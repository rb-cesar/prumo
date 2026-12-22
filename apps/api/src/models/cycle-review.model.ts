import { z } from "zod";

export const cycleReviewModel = z.object({
  cycle_start: z.iso.date(),
  worked: z.string(),
  hindered: z.string(),
  change_next: z.string(),
  saved_on: z.iso.date(),
});

export type CycleReviewModel = z.infer<typeof cycleReviewModel>;
