import { type DomainEvent, eventFactory } from "@prumo/event-log";
import type { EventModel } from "../models/event.model.ts";

export class EventMapper {
  fromDatabase(model: EventModel): DomainEvent {
    return eventFactory.restore({
      sequence: model.sequence,
      id: model.id,
      type: model.type,
      subject: { kind: model.subject_kind, id: model.subject_id },
      actor: model.actor,
      at: model.at.toISOString(),
      data: model.data,
    });
  }
}
