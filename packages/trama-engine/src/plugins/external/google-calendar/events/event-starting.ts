import type { ExternalTranslator } from "../../../../external/external-event-factory.ts";
import { type CalendarItem, signalOf } from "./calendar-item.ts";

/** Um evento com hora que vai começar. Chega de novo a cada olhada, até começar. */
export const eventStarting: ExternalTranslator<"event-starting", CalendarItem> = {
  type: "event-starting",
  translate(item, now) {
    const { startsAt } = item;
    if (startsAt === null || item.isCancelled) return null;
    // O horário entra na chave: remarcar avisa de novo.
    const key = `${item.reference}:${startsAt.toISOString()}`;
    return signalOf(item, { type: "event-starting", key, at: startsAt, now });
  },
};
