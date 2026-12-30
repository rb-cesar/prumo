/* O único caminho entre a Yuna e os services: confere os dados e chama a tool. */

import { ApplicationError } from "../helpers/application-error.ts";
import { stableId } from "../helpers/stable-id.ts";
import type { Tools } from "./tools.ts";

export type ToolCall = { id: string; name: string; input: unknown };

export async function dispatch(tools: Tools, call: ToolCall): Promise<object> {
  const tool = Object.hasOwn(tools, call.name) ? tools[call.name] : undefined;
  if (tool === undefined) return { error: "tool-not-found" };

  const { data, error, success } = tool.input.safeParse(call.input);
  // O motivo volta para a Yuna, que corrige e tenta de novo.
  if (!success) return { error: error.issues[0]?.message ?? "invalid-input" };

  try {
    // O mesmo pedido gera sempre o mesmo id, e não cria duas vezes.
    return await tool.run(data, stableId(call.id));
  } catch (failure) {
    if (failure instanceof ApplicationError) return { error: failure.reason };
    throw failure;
  }
}
