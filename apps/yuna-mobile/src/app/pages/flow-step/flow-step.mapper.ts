/* Os dados de um teste como a tela os mostra: um item de cada vez. */

import { type FlowData, namedItem } from "./named-item";

export type DataPage = {
  rows: { name: string; value: string }[];
  index: number;
  count: number;
};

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

function toPage(data: FlowData, list: string | null, wanted: number): DataPage {
  const items = itemsOf(data, list);
  const index = Math.max(0, Math.min(wanted, items.length - 1));
  const rows = Object.entries(items[index] ?? {}).map(([name, value]) => ({
    name,
    value: written(value),
  }));
  return { rows, index, count: items.length };
}

export const flowStepMapper = { toPage };
