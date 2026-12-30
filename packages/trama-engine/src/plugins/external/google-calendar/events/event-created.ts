import type { ExternalTranslator } from "../../../../external/external-event-factory.ts";
import { type CalendarItem, signalOf } from "./calendar-item.ts";

/** Um evento novo. */
export const eventCreated: ExternalTranslator<"event-created", CalendarItem> = {
  type: "event-created",
  translate: (item, now) =>
    signalOf(item, {
      type: "event-created",
      key: `${item.reference}:created`,
      at: item.changedAt,
      now,
    }),
};
