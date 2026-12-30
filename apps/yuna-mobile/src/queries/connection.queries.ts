/* As contas de fora (Google e GitHub) e o que se escolhe nelas. */

import type { GoogleService } from "@prumo/shared/schemas/connection.schema";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../infra/api-client";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";

export const connectionKeys = { all: ["connections"] as const };

const key = (name: string) => [...connectionKeys.all, name] as const;

export function useConnectionQueries() {
  const { write, isWriting } = useWriteQueries();
  const google = useQuery({
    queryKey: key("google"),
    queryFn: async () => (await apiClient.connections.google.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });
  const gitHub = useQuery({
    queryKey: key("github"),
    queryFn: async () => (await apiClient.connections.github.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });
  const writeConnection = (work: () => Promise<unknown>) => write(work, connectionKeys.all);

  return {
    googleStatus: statusOf(google),
    gitHubStatus: statusOf(gitHub),
    google: google.data ?? null,
    gitHub: gitHub.data?.status ?? null,
    isWriting,
    reload: () => {
      void google.refetch();
      void gitHub.refetch();
    },
    /** O endereço do Google onde a pessoa libera o acesso de um serviço. */
    async startGoogle(service: GoogleService) {
      let url: string | null = null;
      const outcome = await writeConnection(async () => {
        const response = await apiClient.connections.google.authorization.$post({
          json: { service },
        });
        url = (await response.json()).url;
      });
      return outcome.ok ? { ok: true as const, url: url as string | null } : outcome;
    },
    connectGitHub: (token: string) =>
      writeConnection(() => apiClient.connections.github.$put({ json: { token } })),
    disconnectGoogle: () => writeConnection(() => apiClient.connections.google.$delete()),
    disconnectGitHub: () => writeConnection(() => apiClient.connections.github.$delete()),
  };
}

type Choice = { id: string; name: string };

/** As agendas, planilhas e repositórios para os campos de um passo; vazio sem a conta. */
export function useConnectionChoices() {
  const calendars = useQuery({
    queryKey: key("calendars"),
    queryFn: async () => (await apiClient.connections.google.calendars.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
    retry: false,
  });
  const spreadsheets = useQuery({
    queryKey: key("spreadsheets"),
    queryFn: async () => (await apiClient.connections.google.spreadsheets.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
    retry: false,
  });
  const repositories = useQuery({
    queryKey: key("repositories"),
    queryFn: async () => (await apiClient.connections.github.repositories.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
    retry: false,
  });
  return {
    calendars: (calendars.data?.calendars ?? []) as Choice[],
    spreadsheets: (spreadsheets.data?.spreadsheets ?? []) as Choice[],
    repositories: (repositories.data?.repositories ?? []) as string[],
  };
}
