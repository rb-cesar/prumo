/* Da conversa ao plano conferido: escreve, confere e, se não passar, tenta corrigir uma vez. */

import { type BuiltPlan, type FlowPlan, flowPlanSchema } from "trama-engine";
import type { PlanBuilderService } from "../services/plan-builder.service.ts";
import type { WritePlan } from "./plan-writer.ts";

type Attempt = { plan: unknown; problems: string[] };
type Accepted = { plan: FlowPlan; built: Extract<BuiltPlan, { ok: true }> };

async function attempt(written: unknown, builder: PlanBuilderService): Promise<Accepted | Attempt> {
  const parsed = flowPlanSchema.safeParse(written);
  if (!parsed.success) {
    const where = parsed.error.issues[0];
    const detail = where ? `${where.path.join(".")}: ${where.message}` : "";
    return { plan: written, problems: [`Não consegui montar o plano. ${detail}`.trim()] };
  }
  const built = await builder.build(parsed.data);
  return built.ok ? { plan: parsed.data, built } : { plan: parsed.data, problems: built.problems };
}

export async function proposeAutomation(
  write: WritePlan,
  builder: PlanBuilderService,
): Promise<Accepted | Attempt> {
  const first = await attempt(await write(), builder);
  if ("built" in first) return first;
  return attempt(await write(first), builder);
}
