import { type CalendarItem, dayOf, timeOf } from "trama-engine";
import { eventReference } from "../helpers/calendar-reference.ts";
import type { GoogleEvent } from "../infra/google/google-calendar-api.ts";

type Context = {
  calendarId: string;
  timeZone: string | undefined;
  taskId: string | null;
  isCancelled: boolean;
  /** Vale quando o Google não diz quando o evento foi mexido. */
  fallbackChangedAt: Date;
};

/** Do evento como o Google o manda para o evento como o motor o conhece. */
export function calendarItemOf(event: GoogleEvent, context: Context): CalendarItem {
  const { calendarId, timeZone, taskId, isCancelled, fallbackChangedAt } = context;
  const instantOf = (value: string | undefined) => (value === undefined ? null : new Date(value));
  const startsAt = instantOf(event.start?.dateTime);
  const endsAt = instantOf(event.end?.dateTime);
  return {
    calendarId,
    reference: eventReference(calendarId, event.id),
    title: event.summary ?? "Sem título",
    date: startsAt === null ? (event.start?.date ?? null) : dayOf(startsAt, timeZone),
    startTime: startsAt === null ? null : timeOf(startsAt, timeZone),
    endTime: endsAt === null ? null : timeOf(endsAt, timeZone),
    location: event.location ?? null,
    description: event.description ?? null,
    isCancelled,
    changedAt: event.updated === undefined ? fallbackChangedAt : new Date(event.updated),
    startsAt,
    taskId,
  };
}
