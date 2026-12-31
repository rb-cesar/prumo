import type { RoutineWindow } from "@prumo/shared/schemas/routine.schema";
import { momentAt } from "trama-engine";

/** Os horários do dia: o primeiro, e de hora em hora até o último que cabe. */
export function hourlyTimes({ from, to }: RoutineWindow): string[] {
  const [first = 0, minute = "00"] = from.split(":");
  const times: string[] = [];
  for (let hour = Number(first); hour < 24; hour += 1) {
    const time = `${String(hour).padStart(2, "0")}:${minute}`;
    if (time > to) break;
    times.push(time);
  }
  return times;
}

/** Os horários de ontem a amanhã, como instantes, em ordem. */
function around(now: Date, times: readonly string[], timeZone: string): Date[] {
  return [-1, 0, 1]
    .flatMap((day) =>
      times.map((time) => {
        const [hour = 0, minute = 0] = time.split(":").map(Number);
        return momentAt(now, day, hour, minute, timeZone);
      }),
    )
    .sort((left, right) => left.getTime() - right.getTime());
}

/** O último horário que já chegou. */
export function lastSlot(now: Date, times: readonly string[], timeZone: string): Date | undefined {
  return around(now, times, timeZone).findLast((slot) => slot <= now);
}

/** O próximo que ainda vai chegar: é quando o relógio precisa acordar. */
export function nextSlot(now: Date, times: readonly string[], timeZone: string): Date | undefined {
  return around(now, times, timeZone).find((slot) => slot > now);
}
