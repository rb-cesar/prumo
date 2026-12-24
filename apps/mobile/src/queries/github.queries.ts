/* A conta do GitHub ligada ao Prumo: em que pé está, conectar, desconectar e os repositórios dela. */

import type { GitHubRefusal, GitHubStatus } from "@prumo/shared/schemas/connection.schema";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../infra/api-client";
import { openOutside } from "../infra/open-outside";
import { useWriteQueries } from "./_queries.base";

/** A tela do GitHub onde a pessoa cria a chave. */
const NEW_KEY_URL = "https://github.com/settings/personal-access-tokens/new";

export const gitHubKeys = {
  connection: ["github-connection"] as const,
  repositories: ["github-repositories"] as const,
};

/** Os repositórios que a chave alcança; vazio sem conexão, `null` enquanto não se sabe. */
export function useGitHubRepositoriesQuery(): string[] | null {
  const query = useQuery({
    queryKey: gitHubKeys.repositories,
    queryFn: async () => (await apiClient.connections.github.repositories.$get()).json(),
    staleTime: 0,
  });
  return query.data?.repositories ?? null;
}

export function useGitHubConnectionQueries() {
  const { write, isWriting } = useWriteQueries();
  const query = useQuery({
    queryKey: gitHubKeys.connection,
    queryFn: async () => (await apiClient.connections.github.$get()).json(),
    staleTime: 0,
  });
  const gitHubStatus: GitHubStatus | null = query.data?.status ?? null;

  return {
    gitHubStatus,
    isWriting,
    openKeyPage: () => openOutside(NEW_KEY_URL),
    connectGitHub: (token: string) =>
      write<GitHubRefusal>(
        () => apiClient.connections.github.$put({ json: { token } }),
        gitHubKeys.connection,
        gitHubKeys.repositories,
      ),
    disconnectGitHub: () =>
      write<GitHubRefusal>(
        () => apiClient.connections.github.$delete(),
        gitHubKeys.connection,
        gitHubKeys.repositories,
      ),
  };
}
