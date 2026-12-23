import type { EventStore } from "@prumo/event-log";
import type { ActivityResponse } from "@prumo/shared/schemas/activity.schema";
import { activityLines } from "../helpers/activity-lines.ts";
import type { Clock } from "../infra/clock.ts";

/** Quantas linhas cabem na tela Hoje. */
const SHOWN_LINES = 5;
/** Uma linha pode juntar vários eventos, então se lê bem mais do que se mostra. */
const EVENTS_READ = 100;

export class ActivityService {
  private readonly eventStore: EventStore;
  private readonly clock: Clock;

  constructor(eventStore: EventStore, clock: Clock) {
    this.eventStore = eventStore;
    this.clock = clock;
  }

  async recent(): Promise<ActivityResponse> {
    const events = await this.eventStore.listRecent(EVENTS_READ);
    return { today: this.clock.today(), items: activityLines(events).slice(0, SHOWN_LINES) };
  }
}
