import { type Task, taskSchema } from "@prumo/shared/schemas/task.schema";
import { type TaskModel, taskModel } from "../models/task.model.ts";

export class TaskMapper {
  fromDatabase(model: TaskModel): Task {
    return taskSchema.parse({
      id: model.id,
      title: model.title,
      status: model.status,
      priority: model.priority,
      dueDate: model.due_date,
      dueTime: model.due_time,
      milestoneId: model.milestone_id,
      // O banco garante valor e sentido juntos.
      money:
        model.amount_in_cents === null
          ? null
          : {
              amountInCents: model.amount_in_cents,
              direction: model.money_direction,
              envelopeId: model.envelope_id,
            },
      closedDate: model.closed_date,
    });
  }

  toDatabase(task: Task): TaskModel {
    return taskModel.parse({
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      due_date: task.dueDate,
      due_time: task.dueTime,
      milestone_id: task.milestoneId,
      amount_in_cents: task.money?.amountInCents ?? null,
      money_direction: task.money?.direction ?? null,
      envelope_id: task.money?.envelopeId ?? null,
      closed_date: task.closedDate,
    });
  }
}
