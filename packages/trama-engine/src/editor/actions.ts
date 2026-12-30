/* O que se pode pôr num fluxo: as ações que os blocos descrevem. */

import type { FlowBlockFamily } from "../kernel/block.ts";
import type { ActionDescription } from "../kernel/description.ts";
import { registeredBlocks } from "../kernel/registry.ts";
import type { FlowNode, FlowNodeType } from "../model/flow.ts";

export type FlowAction = Omit<ActionDescription, "asksFirst" | "listKey" | "fills"> & {
  /** `bloco:operação`, único. */
  id: string;
  type: FlowNodeType;
  family: FlowBlockFamily;
  /** Os ajustes de partida: na tela a ação já vem escolhida. */
  settings: Readonly<Record<string, unknown>>;
  asksFirst: boolean;
  listKey: "list" | "each" | null;
  fills: Readonly<Record<string, string>>;
};

let cached: readonly FlowAction[] | null = null;

export function listActions(): readonly FlowAction[] {
  cached ??= registeredBlocks.flatMap(({ type, family, actions = [] }) =>
    actions.map(
      (action): FlowAction => ({
        asksFirst: false,
        fills: {},
        ...action,
        listKey: action.listKey ?? null,
        id: `${type}:${action.operation}`,
        type: type as FlowNodeType,
        family,
        settings:
          family === "output"
            ? { operation: action.operation, ...action.preset }
            : { ...action.preset },
      }),
    ),
  );
  return cached;
}

export const actionById = (id: string): FlowAction | null =>
  listActions().find((action) => action.id === id) ?? null;

/** Os blocos salvos antes destas operações não as dizem. */
const LEGACY: Partial<Record<FlowNodeType, string>> = {
  "drive-action": "create",
  "milestone-action": "create-task",
};

/** A ação de um bloco já posto; `null` para um bloco que o editor não oferece. */
export function actionOf(node: FlowNode): FlowAction | null {
  const ofType = listActions().filter((action) => action.type === node.type);
  if (ofType[0]?.family !== "output") return ofType[0] ?? null;
  const operation = (node.settings as { operation?: string | null }).operation ?? LEGACY[node.type];
  return ofType.find((action) => action.operation === operation) ?? null;
}

/** Quando um fluxo começa, numa frase curta. */
export function whenText(start: FlowNode | undefined): string {
  if (!start) return "Ainda não começa sozinho";
  const action = actionOf(start);
  return action?.summarize?.(start.settings as Record<string, unknown>) ?? action?.title ?? "";
}
