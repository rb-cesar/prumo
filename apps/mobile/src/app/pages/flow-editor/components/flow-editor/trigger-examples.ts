/* O que cada Trigger de tarefa mostra no editor: os dados da tarefa escolhida, quando há uma. */

import { taskFlowData } from "@prumo/shared/helpers/task-flow-data";
import type { SheetRowsResponse } from "@prumo/shared/schemas/connection.schema";
import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { Task } from "@prumo/shared/schemas/task.schema";
import {
  type FlowData,
  type FlowDiagram,
  type FlowNode,
  type FlowSettingsOf,
  SAMPLE_TASK,
} from "trama-engine/editor";
import { localToday } from "@/helpers/local-today";

type Records = {
  tasks: readonly Task[];
  milestones: readonly Milestone[];
  /** As primeiras linhas de cada planilha já lida. */
  sheets: ReadonlyMap<string, SheetRowsResponse["rows"]>;
};

/** As planilhas cujas linhas os Triggers do diagrama precisam mostrar. */
export const spreadsheetIdsIn = ({ nodes }: FlowDiagram): string[] =>
  nodes.flatMap((node) =>
    node.type === "sheets-trigger" && node.settings.spreadsheet !== null
      ? [node.settings.spreadsheet.id]
      : [],
  );

/** `null` mostra o exemplo de sempre; `undefined` se a planilha ainda não foi lida. */
function sheetExample(
  { spreadsheet, time }: FlowSettingsOf<"sheets-trigger">,
  sheets: Records["sheets"],
) {
  if (spreadsheet === null) return null;
  const rows = sheets.get(spreadsheet.id);
  if (rows === undefined) return undefined;
  return rows.length === 0 ? null : { linhas: rows, data: localToday(), hora: time };
}

/**
 * `null` enquanto nada foi escolhido; `undefined` se o escolhido ainda não carregou, para o Trigger
 * ficar como está.
 */
export function triggerExampleOf(
  node: FlowNode,
  { tasks, milestones, sheets }: Records,
): FlowData | null | undefined {
  if (node.type === "sheets-trigger") return sheetExample(node.settings, sheets);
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
