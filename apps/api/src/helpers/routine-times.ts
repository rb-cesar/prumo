import { momentAt } from "trama-engine";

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
