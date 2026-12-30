/* A conta do Google ligada ao Prumo: em que pé está, conectar e desconectar. */

import type { CalendarStatus, ConnectionRefusal } from "@prumo/shared/schemas/connection.schema";
import { useQuery } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";
import { apiClient } from "../infra/api-client";
import { openOutside } from "../infra/open-outside";
import { useWriteQueries } from "./_queries.base";

export const connectionKeys = {
  calendar: ["calendar-connection"] as const,
  calendarList: ["calendar-list"] as const,
};

/** As agendas da conta conectada; vazio sem conexão, `null` enquanto não se sabe. */
export function useCalendarListQuery(): Array<{ id: string; name: string }> | null {
  const query = useQuery({
    queryKey: connectionKeys.calendarList,
    queryFn: async () => (await apiClient.connections.google.calendars.$get()).json(),
    staleTime: 0,
  });
  return query.data?.calendars ?? null;
}

export function useConnectionQueries() {
  const { write, isWriting } = useWriteQueries();
  // Sem tempo de validade: quem volta da tela do Google precisa ver a situação nova.
  const query = useQuery({
    queryKey: connectionKeys.calendar,
    queryFn: async () => (await apiClient.connections.google.$get()).json(),
    staleTime: 0,
  });
  const calendarStatus: CalendarStatus | null = query.data?.status ?? null;

  return {
    calendarStatus,
    allowsFiles: query.data?.services.files === "ready",
    isWriting,
    connectCalendar: () =>
      handleError<void, ConnectionRefusal | "api-unavailable" | "invalid-access-key">(async () => {
        const response = await apiClient.connections.google.authorization.$post({ json: {} });
        openOutside((await response.json()).url);
      }),
    disconnectCalendar: () =>
      write<ConnectionRefusal>(
        () => apiClient.connections.google.$delete(),
        connectionKeys.calendar,
      ),
  };
}
