/* Os dados de um teste como a tela os mostra: um cartão por item. */

import { type FlowData, namedItem } from "./named-item";

export type DataItem = { rows: { name: string; value: string }[] };

function written(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return `${value.length} itens`;
  if (typeof value === "object") return JSON.stringify(value);
  const text = String(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text.split("-").reverse().join("/") : text;
}

/** Os itens de `list` ou, sem lista, o objeto inteiro. */
export function itemsOf(data: FlowData, list: string | null): FlowData[] {
  if (list === null) return [data];
  const items = data[list];
  return Array.isArray(items) ? items.map((item) => namedItem(item)) : [];
}

function toItems(data: FlowData, list: string | null): DataItem[] {
  return itemsOf(data, list)
    .map((item) => ({
      rows: Object.entries(item).map(([name, value]) => ({ name, value: written(value) })),
    }))
    .filter((item) => item.rows.length > 0);
}

export const flowStepMapper = { toItems };
