/* Os dias da conversa: a lista e a leitura de um que já passou. Só são pedidos quando a tela abre. */

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { UIMessage } from "ai";
import { yunaDays } from "../infra/yuna-client";
import { STALE_TIME_IN_MS, statusOf } from "./_queries.base";

export const chatDayKeys = {
  list: ["chat-days", "list"] as const,
  day: (day: string) => ["chat-days", "day", day] as const,
};

/** A lista muda com a conversa: cada abertura pergunta de novo. */
const daysQuery = () => queryOptions({ queryKey: chatDayKeys.list, queryFn: yunaDays.list });

const dayQuery = (day: string) =>
  queryOptions({
    queryKey: chatDayKeys.day(day),
    queryFn: () => yunaDays.read(day),
    staleTime: STALE_TIME_IN_MS,
  });

export function useChatDaysQueries() {
  const query = useQuery(daysQuery());

  return {
    status: statusOf(query),
    days: query.data?.days ?? [],
    reload: () => void query.refetch(),
  };
}

export function useChatDayQueries(day: string) {
  const query = useQuery(dayQuery(day));

  return {
    status: statusOf(query),
    messages: (query.data?.messages ?? []) as UIMessage[],
    reload: () => void query.refetch(),
  };
}
