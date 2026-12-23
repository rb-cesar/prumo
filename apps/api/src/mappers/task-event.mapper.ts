import type { DomainEvent } from "@prumo/event-log";
import {
  type TaskEvent,
  type TaskEventKind,
  taskEventSchema,
} from "@prumo/shared/schemas/task-event.schema";

/** Prazo e valor aparecem na tela da tarefa como edição. */
const KINDS_BY_TYPE: Partial<Record<string, TaskEventKind>> = {
  "task.created": "created",
  "task.closed": "closed",
  "task.reopened": "reopened",
  "task.due-date-changed": "edited",
  "task.amount-changed": "edited",
  "task.edited": "edited",
  "task.removed": "removed",
};

/** O histórico que o app mostra na tela da tarefa, a partir do log. */
export class TaskEventMapper {
  /** Uma mudança que gerou mais de um evento de edição é uma linha só. */
  toHistory(events: readonly DomainEvent[]): TaskEvent[] {
    const history: TaskEvent[] = [];
    for (const { sequence, type, subject, actor, at } of events) {
      const kind = KINDS_BY_TYPE[type];
      if (kind === undefined) continue;
      const previous = history.at(-1);
      if (previous?.kind === kind && previous.happenedAt === at) continue;
      history.push(
        taskEventSchema.parse({
          sequence,
          taskId: subject.id,
          kind,
          origin: actor,
          happenedAt: at,
        }),
      );
    }
    return history;
  }
}
