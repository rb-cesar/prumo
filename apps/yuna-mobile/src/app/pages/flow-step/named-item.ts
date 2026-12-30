import type { FlowData } from "trama-engine/editor";

export type { FlowData };

/** Um item simples (um texto, um número) aparece com o nome `item`. */
export function namedItem(item: unknown): FlowData {
  const isNamed = typeof item === "object" && item !== null && !Array.isArray(item);
  return (isNamed ? item : { item }) as FlowData;
}
