/*
 * Como o log vira a lista "Atividade". Uma ação da pessoa pode gerar vários eventos; aqui ela volta a
 * ser uma linha só.
 */

import { type DomainEvent, type EventActor, eventFactory } from "@prumo/event-log";
import type { ActivityItem } from "@prumo/shared/schemas/activity.schema";

/** Repetir a mesma ação dentro deste tempo não abre outra linha. */
const REPEAT_WINDOW_IN_MS = 10 * 60 * 1000;
/** Excluir um milestone solta as tarefas e o remove em seguida. */
const REMOVAL_WINDOW_IN_MS = 5 * 1000;
/** Quantos nomes aparecem quando várias tarefas nascem juntas. */
const SHOWN_TITLES = 2;

const ACTOR_NAMES: Record<EventActor, string> = {
  person: "Você",
  chat: "O chat",
  flow: "Um fluxo",
  calendar: "pela agenda",
};

const BIRTH_TYPES = new Set(["task.created", "task.closed"]);
const TASK_EDIT_TYPES = new Set(["task.edited", "task.due-date-changed", "task.amount-changed"]);

const timeBetween = (newer: DomainEvent, older: DomainEvent) =>
  Date.parse(newer.at) - Date.parse(older.at);

const titleOf = ({ data }: DomainEvent) => String(data.title);

/** A tarefa que ficou solta só porque o milestone foi excluído: a exclusão já conta isso. */
function isRelease(event: DomainEvent, removals: readonly DomainEvent[]): boolean {
  const { type, data, actor } = event;
  if (type !== "task.edited" || String(data.fields) !== "milestoneId") return false;
  return removals.some(
    (removal) =>
      removal.actor === actor &&
      removal.sequence > event.sequence &&
      timeBetween(removal, event) <= REMOVAL_WINDOW_IN_MS,
  );
}

/** Se os dois eventos, um logo depois do outro, contam a mesma ação. */
function isSameAct(newer: DomainEvent, older: DomainEvent): boolean {
  if (newer.actor !== older.actor) return false;
  // Gravados juntos: tarefas que nasceram de uma vez, com ou sem a conclusão delas.
  if (newer.at === older.at && BIRTH_TYPES.has(newer.type) && BIRTH_TYPES.has(older.type)) {
    return true;
  }
  if (newer.subject.id !== older.subject.id) return false;
  if (timeBetween(newer, older) > REPEAT_WINDOW_IN_MS) return false;
  const bothEdits = TASK_EDIT_TYPES.has(newer.type) && TASK_EDIT_TYPES.has(older.type);
  return bothEdits || newer.type === older.type;
}

function listed(titles: readonly string[]): string {
  const extra = titles.length - SHOWN_TITLES;
  if (extra > 0) return `${titles.slice(0, SHOWN_TITLES).join(", ")} e mais ${extra}`;
  return titles.join(" e ");
}

/** O que foi feito, sem o autor. Recebe do mais novo para o mais antigo. */
function deedOf(act: readonly [DomainEvent, ...DomainEvent[]]): string {
  const [newest] = act;
  const born = act.filter(({ type }) => type === "task.created").reverse();
  const [first] = born;
  if (first !== undefined) {
    if (born.length > 1) return `criou as tarefas ${listed(born.map(titleOf))}`;
    const created = eventFactory.describe(first);
    return act.some(({ type }) => type === "task.closed") ? `${created}, já concluída` : created;
  }
  const isMixed = act.some(({ type }) => type !== newest.type);
  if (isMixed) return `editou a tarefa ${titleOf(newest)}`;
  return eventFactory.describe(newest);
}

/** Recebe os eventos do mais novo para o mais antigo e devolve as linhas na mesma ordem. */
export function activityLines(events: readonly DomainEvent[]): ActivityItem[] {
  const removals = events.filter(({ type }) => type === "milestone.removed");
  const acts: [DomainEvent, ...DomainEvent[]][] = [];
  for (const event of events) {
    if (isRelease(event, removals)) continue;
    const act = acts.at(-1);
    const previous = act?.at(-1);
    if (act !== undefined && previous !== undefined && isSameAct(previous, event)) act.push(event);
    else acts.push([event]);
  }
  return acts.map((act) => {
    const [{ id, at, actor, subject }] = act;
    const text = `${ACTOR_NAMES[actor]} ${deedOf(act)}`;
    return { id, at, actor, subjectKind: subject.kind, text };
  });
}
