/* O que há de errado com um dado usado num campo: não chega, ou chega de outro tipo. */

import type { FlowField, FlowFieldKind } from "trama-engine/editor";

const KIND_NAMES: Record<FlowFieldKind, string> = {
  text: "texto",
  number: "número",
  date: "data",
  time: "hora",
  list: "lista",
};

/** `null` se o dado chega como o campo precisa. */
export function fieldIssue(
  incoming: readonly FlowField[],
  { name, kind }: FlowField,
): string | null {
  const arriving = incoming.find((field) => field.name === name);
  if (arriving === undefined) return `“${name}” não chega do Node anterior.`;
  if (arriving.kind === kind) return null;
  return `“${name}” chega como ${KIND_NAMES[arriving.kind]}, e aqui precisa de ${KIND_NAMES[kind]}.`;
}
