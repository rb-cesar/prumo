import { timeOf } from "trama-engine";
import type { GoogleEvent } from "../infra/google/google-calendar-api.ts";
import { addDays, addMinutes } from "./calendar-times.ts";

const MINUTE_IN_MS = 60_000;
const DAY_IN_MS = 86_400_000;
const DEFAULT_DURATION_IN_MINUTES = 60;

/**
 * O começo e o fim de um evento; `time` nulo é o dia inteiro. O outro lado vai como `null` para que mudar
 * um evento de hora marcada para dia inteiro, ou o contrário, não deixe os dois preenchidos.
 */
export function eventTimes(
  date: string,
  time: string | null,
  durationInMinutes: number,
  timeZone: string | undefined,
) {
  if (time === null) {
    return {
      start: { date, dateTime: null },
      end: { date: addDays(date, 1), dateTime: null },
    };
  }
  return {
    start: { date: null, dateTime: addMinutes(date, time, 0), timeZone },
    end: { date: null, dateTime: addMinutes(date, time, durationInMinutes), timeZone },
  };
}

type TimeChange = {
  date: string | null;
  time: string | null;
  isAllDay: boolean;
  durationInMinutes: number | null;
};

/** Os novos horários de um evento que já existe; `null` se nada neles muda. */
export function changedEventTimes(
  event: GoogleEvent,
  { date, time, isAllDay, durationInMinutes }: TimeChange,
  timeZone: string | undefined,
) {
  if (date === null && time === null && durationInMinutes === null && !isAllDay) return null;
  const startsAt = event.start?.dateTime;
  const endsAt = event.end?.dateTime;
  const wasTimed = startsAt !== undefined && endsAt !== undefined;
  const oldDate = event.start?.date ?? startsAt?.slice(0, 10);
  const newDate = date ?? oldDate;
  if (newDate === undefined) return null;
  const startTime = isAllDay
    ? null
    : (time ?? (wasTimed ? timeOf(new Date(startsAt), timeZone) : null));
  if (startTime === null) {
    // Dia inteiro: quem durava vários dias continua durando.
    const first = event.start?.date;
    const last = event.end?.date;
    const days =
      first === undefined || last === undefined
        ? 1
        : Math.round((Date.parse(last) - Date.parse(first)) / DAY_IN_MS);
    return {
      start: { date: newDate, dateTime: null },
      end: { date: addDays(newDate, days), dateTime: null },
    };
  }
  const minutes =
    durationInMinutes ??
    (wasTimed
      ? (Date.parse(endsAt) - Date.parse(startsAt)) / MINUTE_IN_MS
      : DEFAULT_DURATION_IN_MINUTES);
  return eventTimes(newDate, startTime, minutes, timeZone);
}
