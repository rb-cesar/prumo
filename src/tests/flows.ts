/* Grava e lê fluxos e execuções no banco de teste, pelos mesmos repositórios do app. */

import type { Flow } from "trama-engine";
import { SqliteFlowRepository } from "@/repositories/flow.repository";
import { SqliteFlowRunRepository } from "@/repositories/flow-run.repository";

export async function seedFlows(...flows: Flow[]): Promise<void> {
  const repository = new SqliteFlowRepository();
  for (const flow of flows) await repository.save(flow);
}

export const savedFlows = () => new SqliteFlowRepository().list();

export const savedRuns = () => new SqliteFlowRunRepository().listRecent(100);
