/*
 * O que aconteceu no Prumo, para a tela Hoje.
 */

import { useQuery } from "@tanstack/react-query";
import { localToday } from "../helpers/local-today";
import { apiClient } from "../infra/api-client";
import { STALE_TIME_IN_MS } from "./_queries.base";
import { activityKeys } from "./activity-keys";

export function useActivityQueries() {
  const query = useQuery({
    queryKey: activityKeys.all,
    queryFn: async () => (await apiClient.activity.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
    // Um fluxo pode andar sozinho, pelo relógio, com a tela aberta.
    refetchInterval: STALE_TIME_IN_MS,
  });

  return {
    today: query.data?.today ?? localToday(),
    /** Vazio enquanto carrega: a lista não segura o resto da tela. */
    items: query.data?.items ?? [],
  };
}
