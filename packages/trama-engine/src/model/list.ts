/* Uma lista que passa entre os Nodes: cada item é uma linha, com os valores por nome. */

import { type FlowData, type FlowField, fits, kindOf } from "./data.ts";

/** A lista de um campo; `null` se ele não veio como lista. */
export function listOf(data: FlowData, name: string): FlowData[string][] | null {
  const value = data[name];
  return fits(value, "list") ? (value as FlowData[string][]) : null;
}

/**
 * Os valores de um item por nome. Um item simples chama-se `item`; uma linha em ordem (`[]`) não tem
 * nomes, e devolve `null`.
 */
export function namedItem(item: FlowData[string]): FlowData | null {
  if (Array.isArray(item)) return null;
  return typeof item === "object" && item !== null ? item : { item };
}

/** As colunas que os itens têm, com o tipo do primeiro valor preenchido de cada uma. */
export function columnsOf(value: unknown): FlowField[] {
  if (!Array.isArray(value)) return [];
  const columns = new Map<string, FlowField | null>();
  for (const item of value) {
    const named = namedItem(item as FlowData[string]);
    if (named === null) continue;
    for (const [name, cell] of Object.entries(named)) {
      if (columns.get(name)) continue;
      const isBlank = cell === null || cell === "";
      columns.set(name, isBlank ? null : { name, kind: kindOf(cell) });
    }
  }
  return [...columns].map(([name, field]) => field ?? { name, kind: "text" });
}
