import type { CalendarStatus } from "@prumo/shared/schemas/connection.schema";
import { useNotice } from "@/app/components/molecules/notice";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useConnectionQueries } from "@/queries/connection.queries";

type ConnectionView = { text: string; action: "connect" | "disconnect" | null; label: string };

const VIEWS: Record<CalendarStatus, ConnectionView> = {
  unavailable: { text: "Falta configurar o acesso no servidor.", action: null, label: "" },
  disconnected: { text: "Não conectada.", action: "connect", label: "Conectar" },
  connected: { text: "Conectada.", action: "disconnect", label: "Desconectar" },
  expired: { text: "O Google pediu para conectar de novo.", action: "connect", label: "Conectar" },
};

export function useCalendarConnection() {
  const { calendarStatus, isWriting, connectCalendar, disconnectCalendar } = useConnectionQueries();
  const notice = useNotice();

  return {
    view: {
      connection: calendarStatus === null ? null : VIEWS[calendarStatus],
      noticeText: notice.text,
      isWriting,
    },
    actions: {
      async act(action: "connect" | "disconnect"): Promise<void> {
        const outcome = await (action === "connect" ? connectCalendar() : disconnectCalendar());
        if (outcome.ok) return;
        notice.say(
          outcome.reason === "calendar-unavailable"
            ? VIEWS.unavailable.text
            : failureMapper.toText(outcome.reason),
        );
      },
    },
  };
}
