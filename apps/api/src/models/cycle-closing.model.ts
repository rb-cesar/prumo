import { z } from "zod";

/** A tabela `cycle_closings`. */
export const cycleClosingModel = z.object({
  cycle_start: z.iso.date(),
  planned_count: z.number().int(),
});

export type CycleClosingModel = z.infer<typeof cycleClosingModel>;
