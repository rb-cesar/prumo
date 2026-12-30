import { describeDay } from "@prumo/shared/helpers/day-labels";
import { router, useLocalSearchParams } from "expo-router";
import { chatPageMapper } from "@/app/pages/chat/chat-page.mapper";
import { localToday } from "@/helpers/local-today";
import { useChatDayQueries } from "@/queries/chat-day.queries";

export function useDayPage() {
  const { day } = useLocalSearchParams<{ day: string }>();
  const conversation = useChatDayQueries(day);

  return {
    state: { status: conversation.status },
    view: {
      title: describeDay(day, localToday()),
      entries: chatPageMapper.toPastEntries(conversation.messages),
    },
    actions: { goBack: () => router.back(), reload: conversation.reload },
  };
}
