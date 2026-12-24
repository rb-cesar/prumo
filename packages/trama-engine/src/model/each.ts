/*
 * O que as Actions "para cada item" têm em comum: a lista, o modo e o relato do que falhou. Cada plugin
 * escreve a sua Action e usa só as peças que fazem sentido no serviço dele.
 */

import { z } from "zod";
import type { FlowData } from "./data.ts";
import { listOf, namedItem } from "./list.ts";

/** `once` percorre a lista toda e age uma vez; `each` age a cada item, e uma falha não para as outras. */
export const eachModeSchema = z.enum(["each", "once"]);
export type EachMode = z.output<typeof eachModeSchema>;

/** Os itens da lista, pelos nomes das colunas; um texto se não dá para usar. */
export function itemsOf(input: FlowData, list: string | null, limit: number): FlowData[] | string {
  const items = list === null ? null : listOf(input, list);
  if (items === null) return "Não chegou a lista.";
  if (items.length > limit) return `A lista tem ${items.length} itens; o limite é ${limit}.`;
  const named = items.map(namedItem);
  return named.every((item) => item !== null) ? named : "A lista não tem colunas com nome.";
}

/**
 * Age item por item, até o fim. `act` devolve o motivo quando um item não dá; o relato diz quais
 * falharam, ou é `null` se todos deram certo.
 */
export async function actOnEach(
  items: readonly FlowData[],
  act: (item: FlowData, index: number) => Promise<string | null>,
): Promise<string | null> {
  const failures: string[] = [];
  for (const [index, item] of items.entries()) {
    const reason = await act(item, index).catch((error) => {
      console.error(error);
      return "algo deu errado";
    });
    if (reason !== null) failures.push(`item ${index + 1}: ${reason}`);
  }
  if (failures.length === 0) return null;
  const done = items.length - failures.length;
  return `Feitos ${done} de ${items.length}. Falharam ${failures.join("; ")}.`;
}
