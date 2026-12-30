import type { Profile } from "@prumo/shared/schemas/profile.schema";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../infra/api-client";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";

const profileKeys = { all: ["profile"] as const };

export function useProfileQueries() {
  const { write } = useWriteQueries();
  const profile = useQuery({
    queryKey: profileKeys.all,
    queryFn: async () => (await apiClient.profile.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });

  return {
    status: statusOf(profile),
    profile: profile.data ?? null,
    reload: () => void profile.refetch(),
    save: (changed: Profile) =>
      write(() => apiClient.profile.$put({ json: changed }), profileKeys.all),
  };
}
