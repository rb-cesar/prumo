/*
 * O que os controllers têm em comum.
 */

import { useQueryClient } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";

/**
 * Grava e atualiza as consultas das chaves dadas. O pedido recusado volta como `{ ok: false, reason }`
 * e não atualiza nada.
 */
export function useWriteController() {
  const queryClient = useQueryClient();
  return async function write<Reason extends string>(
    work: () => Promise<unknown>,
    ...queryKeys: ReadonlyArray<readonly string[]>
  ) {
    const outcome = await handleError<unknown, Reason>(work);
    if (outcome.ok) {
      await Promise.all(queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    }
    return outcome;
  };
}
