/*
 * O que os arquivos de queries têm em comum.
 */

import { type UseQueryResult, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { handleError } from "../helpers/handle-error";
import { activityKeys } from "./activity-keys";

/**
 * Por quanto tempo o que veio da API vale sem perguntar de novo. Gravar atualiza na hora; isto evita
 * um pedido repetido quando outra peça da tela usa a mesma consulta.
 */
export const STALE_TIME_IN_MS = 30_000;

/** Se a atualização falha, o que já estava na tela continua valendo. */
export function statusOf(query: UseQueryResult): "loading" | "error" | "ready" {
  if (query.data !== undefined) return "ready";
  return query.isError ? "error" : "loading";
}

/**
 * Grava e atualiza as consultas das chaves dadas. O pedido recusado volta como `{ ok: false, reason }`
 * e não atualiza nada. `isWriting` serve para não deixar tocar duas vezes no mesmo botão.
 */
export function useWriteQueries() {
  const queryClient = useQueryClient();
  const [isWriting, setIsWriting] = useState(false);

  async function write<Reason extends string>(
    work: () => Promise<unknown>,
    ...queryKeys: ReadonlyArray<readonly string[]>
  ) {
    setIsWriting(true);
    try {
      const outcome = await handleError<unknown, Reason | "api-unavailable" | "invalid-access-key">(
        work,
      );
      if (outcome.ok) {
        // Toda gravação aparece na Atividade, além do que ela própria muda.
        const changed = [...queryKeys, activityKeys.all];
        await Promise.all(changed.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      }
      return outcome;
    } finally {
      setIsWriting(false);
    }
  }

  return { write, isWriting };
}

/** Pergunta de novo o que não carregou. */
export function useReloadQueries() {
  const queryClient = useQueryClient();
  return () => void queryClient.refetchQueries({ type: "active" });
}
