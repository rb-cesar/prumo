/* Map: monta cada item de uma lista de novo, escolhendo as colunas, os nomes e o que vai em cada uma. */

import { z } from "zod";
import { type BlockResult, defineTreatment, failed } from "../kernel/block.ts";
import type { FlowData } from "../model/data.ts";
import { listOf, namedItem } from "../model/list.ts";
import {
  isEmptyText,
  resolveCell,
  type TextSource,
  textSourceSchema,
} from "../model/value-source.ts";

const columnSchema = z.object({
  /** O nome da coluna no item que sai. */
  name: z.string(),
  /** Os dados daqui são as colunas do item, e não os campos que chegam ao Node. */
  value: textSourceSchema.nullable(),
});
export type MapColumn = z.output<typeof columnSchema>;

const settingsSchema = z.object({
  list: z.string().nullable(),
  columns: z.array(columnSchema),
});
export type MapSettings = z.output<typeof settingsSchema>;

function isIncomplete({ list, columns }: MapSettings): boolean {
  const names = columns.map((column) => column.name.trim());
  const hasBadName = names.includes("") || new Set(names).size !== names.length;
  return (
    list === null || columns.length === 0 || hasBadName || columns.some((c) => isEmptyText(c.value))
  );
}

/** Um dado sozinho vai como é (a data não muda de formato); misturado com texto, vira texto. */
function cellOf(source: TextSource | null, item: FlowData) {
  const [only, ...rest] = source?.from === "template" ? source.parts : [];
  const name = source?.from === "field" ? source.name : undefined;
  const alone = only !== undefined && rest.length === 0 && "field" in only ? only.field : name;
  return alone === undefined ? resolveCell(source, item) : (item[alone] ?? null);
}

function mapped({ list, columns }: MapSettings, input: FlowData): BlockResult {
  const items = list === null ? null : listOf(input, list);
  if (list === null || items === null) {
    return failed("invalid-data", "Não chegou a lista para mudar.");
  }
  const result: FlowData[] = [];
  for (const item of items) {
    const named = namedItem(item);
    if (named === null) return failed("invalid-data", "A lista não tem colunas com nome.");
    result.push(
      Object.fromEntries(columns.map(({ name, value }) => [name.trim(), cellOf(value, named)])),
    );
  }
  return { kind: "continue", port: "out", output: { ...input, [list]: result } };
}

export const mapNode = defineTreatment({
  type: "map",
  family: "treatment",
  settings: settingsSchema,
  initialSettings: { list: null, columns: [{ name: "", value: null }] },
  ports: ["out"],
  isIncomplete,
  needs: ({ list }) => (list === null ? [] : [{ name: list, kind: "list" as const }]),
  apply: mapped,
  run: async ({ settings, input }) => mapped(settings, input),
});
