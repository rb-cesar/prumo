/* O que cada Trigger de tarefa mostra no editor: os dados da tarefa escolhida, quando há uma. */

import { taskFlowData } from "@prumo/shared/helpers/task-flow-data";
import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { Task } from "@prumo/shared/schemas/task.schema";
import { type FlowData, type FlowNode, SAMPLE_TASK } from "trama-engine/editor";

type Records = { tasks: readonly Task[]; milestones: readonly Milestone[] };

/**
 * `null` enquanto nada foi escolhido; `undefined` se o escolhido ainda não carregou, para o Trigger
 * ficar como está.
 */
export function triggerExampleOf(
  node: FlowNode,
  { tasks, milestones }: Records,
): FlowData | null | undefined {
  const titleOf = (id: string | null) => milestones.find((other) => other.id === id)?.title ?? null;
  if (node.type === "task-trigger") {
    const { taskId } = node.settings;
    if (taskId === null) return null;
    const task = tasks.find((other) => other.id === taskId);
    return task === undefined ? undefined : taskFlowData(task, titleOf(task.milestoneId));
  }
  if (node.type !== "milestone-trigger") return undefined;
  const { milestoneId, event } = node.settings;
  if (milestoneId === null) return null;
  const title = titleOf(milestoneId);
  if (title === null) return undefined;
  // Não há uma tarefa certa: é um exemplo, só com o milestone de verdade.
  const situacao = event === "closed" ? "concluída" : "aberta";
  return { ...SAMPLE_TASK, milestone: title, situacao };
}
