/** Que eventos cada mudança numa tarefa gera. */

import { type EventActor, eventFactory, type NewEvent } from "@prumo/event-log";
import type { Task } from "@prumo/shared/schemas/task.schema";

const about = (task: Task, actor: EventActor) => ({ subjectId: task.id, actor });

/** A que nasce fechada tem os dois eventos. */
export function taskCreationEvents(task: Task, actor: EventActor): NewEvent[] {
  const draft = { ...about(task, actor), data: { title: task.title } };
  const created = eventFactory.create("task.created", draft);
  if (task.status !== "closed") return [created];
  return [created, eventFactory.create("task.closed", draft)];
}

/** Concluída ou reaberta, conforme a tarefa ficou. */
export function taskStatusEvent(task: Task, actor: EventActor): NewEvent {
  const type = task.status === "closed" ? "task.closed" : "task.reopened";
  return eventFactory.create(type, { ...about(task, actor), data: { title: task.title } });
}

/** Prazo e valor têm eventos próprios; o resto que mudou vai junto num "editada". */
export function taskEditEvents(before: Task, after: Task, actor: EventActor): NewEvent[] {
  const events: NewEvent[] = [];
  const { title } = after;

  const due = { before: dueOf(before), after: dueOf(after) };
  if (!isSame(due.before, due.after)) {
    const data = { title, ...due };
    events.push(eventFactory.create("task.due-date-changed", { ...about(after, actor), data }));
  }

  const amount = { before: amountOf(before), after: amountOf(after) };
  if (!isSame(amount.before, amount.after)) {
    const data = { title, ...amount };
    events.push(eventFactory.create("task.amount-changed", { ...about(after, actor), data }));
  }

  const changed: string[] = (["title", "priority", "milestoneId", "closedDate"] as const).filter(
    (field) => before[field] !== after[field],
  );
  // Pôr ou tirar o valor já está no evento do valor; trocar só o envelope é edição.
  if (before.money && after.money && before.money.envelopeId !== after.money.envelopeId) {
    changed.push("envelopeId");
  }
  if (changed.length > 0) {
    const data = { title, fields: changed };
    events.push(eventFactory.create("task.edited", { ...about(after, actor), data }));
  }
  return events;
}

/** A tarefa que ficou solta porque o milestone dela foi excluído. */
export function taskReleaseEvent(task: Task, actor: EventActor): NewEvent {
  const data = { title: task.title, fields: ["milestoneId"] };
  return eventFactory.create("task.edited", { ...about(task, actor), data });
}

export function taskRemovalEvent(task: Task, actor: EventActor): NewEvent {
  return eventFactory.create("task.removed", {
    ...about(task, actor),
    data: { title: task.title },
  });
}

const dueOf = ({ dueDate, dueTime }: Task) => ({ date: dueDate, time: dueTime });

const amountOf = ({ money }: Task) =>
  money === null ? null : { amountInCents: money.amountInCents, direction: money.direction };

const isSame = (first: unknown, second: unknown) =>
  JSON.stringify(first) === JSON.stringify(second);
