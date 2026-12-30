/** Que eventos cada mudança num milestone gera. */

import { type EventActor, eventFactory, type NewEvent } from "@prumo/event-log";
import type { Milestone } from "@prumo/shared/schemas/milestone.schema";

const titled = ({ id, title }: Milestone, actor: EventActor) => ({
  subjectId: id,
  actor,
  data: { title },
});

export function milestoneCreationEvent(milestone: Milestone, actor: EventActor): NewEvent {
  return eventFactory.create("milestone.created", titled(milestone, actor));
}

/** Sem mudança, nenhum evento. */
export function milestoneEditEvents(
  before: Milestone,
  after: Milestone,
  actor: EventActor,
): NewEvent[] {
  const fields = (["title", "dueDate"] as const).filter((field) => before[field] !== after[field]);
  if (fields.length === 0) return [];
  const data = { title: after.title, fields };
  return [eventFactory.create("milestone.edited", { subjectId: after.id, actor, data })];
}

/** Fechar o que já está fechado não gera evento. */
export function milestoneStatusEvents(
  before: Milestone,
  after: Milestone,
  actor: EventActor,
): NewEvent[] {
  if (before.closedDate === after.closedDate) return [];
  const type = after.closedDate === null ? "milestone.reopened" : "milestone.closed";
  return [eventFactory.create(type, titled(after, actor))];
}

export function milestoneRemovalEvent(milestone: Milestone, actor: EventActor): NewEvent {
  return eventFactory.create("milestone.removed", titled(milestone, actor));
}
