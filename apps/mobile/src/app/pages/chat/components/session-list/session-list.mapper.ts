import { describeDay } from "@prumo/shared/helpers/day-labels";
import type { ChatSessionListResponse } from "@prumo/shared/schemas/chat.schema";
import { localToday } from "@/helpers/local-today";

export type SessionView = { id: string; title: string; whenText: string; isOpen: boolean };

/** "Hoje, 14:10" ou "sex, 18 dez", no fuso do aparelho. */
function whenOf(updatedAt: string, today: string): string {
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return "";
  const day = localToday(date);
  if (day !== today) return describeDay(day, today);
  const time = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `Hoje, ${time}`;
}

function toViews(
  sessions: ChatSessionListResponse["sessions"],
  openId: string,
  today = localToday(),
): SessionView[] {
  return sessions.map(({ id, title, updatedAt }) => ({
    id,
    title,
    whenText: whenOf(updatedAt, today),
    isOpen: id === openId,
  }));
}

export const sessionListMapper = { toViews };
