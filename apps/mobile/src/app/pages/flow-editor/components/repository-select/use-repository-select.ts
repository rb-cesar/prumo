import { useGitHubRepositoriesQuery } from "@/queries/github.queries";

export function useRepositorySelect(value: string | null) {
  const listed = useGitHubRepositoriesQuery();
  const repositories = listed ?? [];
  // O repositório já escolhido continua na lista mesmo sem conexão.
  const isMissing = value !== null && !repositories.includes(value);

  return {
    view: {
      repositories: isMissing ? [value, ...repositories] : repositories,
      isEmpty: listed !== null && listed.length === 0,
    },
  };
}
