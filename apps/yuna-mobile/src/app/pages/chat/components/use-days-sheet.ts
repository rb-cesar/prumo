import { describeDay } from "@prumo/shared/helpers/day-labels";
import { router } from "expo-router";
import { localToday } from "@/helpers/local-today";
import { useChatDaysQueries } from "@/queries/chat-day.queries";

export function useDaysSheet(onClose: () => void) {
  const days = useChatDaysQueries();
  const today = localToday();

  return {
    state: { status: days.status },
    view: {
      days: days.days.map(({ day, preview, isCurrent }) => {
        const label = describeDay(day, today);
        return { day, preview, isCurrent, label: isCurrent ? `${label} · atual` : label };
      }),
    },
    actions: {
      reload: days.reload,
      /** O dia atual é a própria tela de baixo. */
      open(day: string, isCurrent: boolean) {
        onClose();
        if (!isCurrent) router.push(`/day/${day}`);
      },
    },
  };
}
