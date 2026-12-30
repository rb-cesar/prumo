/*
 * "Para cada item": quando um bloco aponta para uma lista, a mesma ação roda uma vez por item dela,
 * com as colunas do item no lugar do que chegou. Serve a qualquer plugin; nenhum precisa saber disso.
 */

import { type BlockResult, failed, finished } from "../kernel/block.ts";
import type { FlowData } from "./data.ts";
import { actOnEach, itemsOf } from "./each.ts";

/** Poucos, porque os serviços de fora limitam quem escreve muito seguido. */
export const MAX_ITEMS = 50;

type ItemRun = { input: FlowData; stepId: string };

export async function perItem<Run extends ItemRun>(
  run: Run,
  list: string | null,
  act: (run: Run) => Promise<BlockResult>,
): Promise<BlockResult> {
  if (list === null) return act(run);
  const items = itemsOf(run.input, list, MAX_ITEMS);
  if (typeof items === "string") return failed("invalid-data", items);
  const report = await actOnEach(items, async (item, index) => {
    const result = await act({ ...run, input: item, stepId: `${run.stepId}:${index}` });
    return result.kind === "fail" ? (result.detail ?? result.reason) : null;
  });
  return report === null ? finished(run.input) : failed("invalid-data", report);
}
