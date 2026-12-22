/* Fluxos para os testes de tela: montar, gravar, ler e pôr para andar, pelas mesmas peças do app. */

import type { Flow } from "trama-engine";
import { automationService } from "@/controllers/automation.controller";
import { SqliteFlowRepository } from "@/repositories/flow.repository";
import { SqliteFlowRunRepository } from "@/repositories/flow-run.repository";
import { FlowInspectionService } from "@/services/flow-inspection.service";
import { TaskService } from "@/services/task.service";

export { makeEdge, makeFlow, makeNode } from "trama-engine/testing";

export async function seedFlows(...flows: Flow[]): Promise<void> {
  const repository = new SqliteFlowRepository();
  for (const flow of flows) await repository.save(flow);
}

export const savedFlows = () => new SqliteFlowRepository().list();

export const savedRuns = () => new SqliteFlowRunRepository().listRecent(100);

export const inspectedOf = (flow: Flow) => new FlowInspectionService().inspect(flow.diagram);

/** A pessoa cria uma tarefa, e os fluxos reagem. */
export async function createTaskAndRunFlows(
  request: Parameters<TaskService["createTask"]>[0],
): Promise<void> {
  await new TaskService().createTask(request);
  await automationService.catchUp();
}
