/*
 * O que a tela Histórico pede à API.
 */

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiClient, settleCycles } from "../infra/api-client";
import { STALE_TIME_IN_MS, statusOf } from "./_queries.base";

export const historyKeys = { all: ["history"] as const };

/** `timelineLimit` é quantos eventos a cronologia mostra. */
export function useHistoryQueries(timelineLimit: number) {
  const historyQuery = useQuery({
    queryKey: [...historyKeys.all, timelineLimit],
    queryFn: async () => {
      await settleCycles();
      const query = { timelineLimit: String(timelineLimit) };
      return (await apiClient.history.$get({ query })).json();
    },
    // "Ver mais" não apaga o que já está na tela.
    placeholderData: keepPreviousData,
    staleTime: STALE_TIME_IN_MS,
  });

  return {
    status: statusOf(historyQuery),
    /** `null` enquanto carrega ou se não carregou. */
    history: historyQuery.data ?? null,
    reload: () => void historyQuery.refetch(),
  };
}
