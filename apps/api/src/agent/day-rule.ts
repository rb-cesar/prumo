/*
 * Quando a conversa vira o dia. A sessão é automática: uma nova começa quando o dia mudou e houve um
 * tempo sem conversa, então quem atravessa a meia-noite conversando continua na mesma.
 */

import { IDLE_BEFORE_NEW_DAY_IN_MS } from "@prumo/shared/schemas/chat-day.schema";
import type { UIMessage } from "ai";

const LONGEST_PREVIEW = 80;

/** Quando a conversa atual começou e quando teve a última mensagem. */
export type Stamps = { startedAt: number; lastAt: number };

/** `AAAA-MM-DD` no fuso da pessoa; sv-SE já formata assim. */
export function dayOf(at: number, timeZone: string): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short" }).format(at);
}

export function isDayOver({ startedAt, lastAt }: Stamps, now: number, timeZone: string): boolean {
  const changedDay = dayOf(startedAt, timeZone) !== dayOf(now, timeZone);
  return changedDay && now - lastAt >= IDLE_BEFORE_NEW_DAY_IN_MS;
}

/** O começo da conversa, para reconhecer o dia na lista. */
export function previewOf(messages: readonly UIMessage[]): string {
  const parts = messages.find((message) => message.role === "user")?.parts ?? [];
  const text = parts.map((part) => (part.type === "text" ? part.text : "")).join(" ");
  return text.replace(/\s+/g, " ").trim().slice(0, LONGEST_PREVIEW);
}
