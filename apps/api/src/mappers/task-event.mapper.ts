import { type TaskEvent, taskEventSchema } from "@prumo/shared/schemas/task-event.schema";
import type { TaskEventModel } from "../models/task-event.model.ts";

/** Só lê: quem grava os eventos é o SQL da própria mudança. */
export class TaskEventMapper {
  fromDatabase(model: TaskEventModel): TaskEvent {
    return taskEventSchema.parse({
      sequence: model.sequence,
      taskId: model.task_id,
      kind: model.kind,
      origin: model.origin,
      happenedAt: model.happened_at.toISOString(),
    });
  }
}
