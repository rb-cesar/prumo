import { z } from "zod";

/** Quem interpreta a frase. */
export const planDrafterEngineSchema = z.enum(["rules", "trained-model"]);

export type PlanDrafterEngine = z.infer<typeof planDrafterEngineSchema>;
