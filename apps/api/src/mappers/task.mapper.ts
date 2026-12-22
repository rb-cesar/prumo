import { type Task, taskSchema } from "@prumo/shared/schemas/task.schema";
import { type TaskModel, taskModel } from "../models/task.model.ts";

/** Converte a tarefa da tabela para o código, e o contrário, conferindo o resultado. */
export class TaskMapper {
  fromDatabase(model: TaskModel): Task {
    return taskSchema.parse({
      id: model.id,
      title: model.title,
      stage: model.stage,
      priority: model.priority,
      dueDate: model.due_date,
      dueTime: model.due_time,
      cycleStart: model.cycle_start,
      // O banco garante que o valor e o sentido vêm juntos.
      money:
        model.amount_in_cents === null
          ? null
          : {
              amountInCents: model.amount_in_cents,
              direction: model.money_direction,
              envelopeId: model.envelope_id,
            },
      doneDate: model.done_date,
    });
  }

  toDatabase(task: Task): TaskModel {
    return taskModel.parse({
      id: task.id,
      title: task.title,
      stage: task.stage,
      priority: task.priority,
      due_date: task.dueDate,
      due_time: task.dueTime,
      cycle_start: task.cycleStart,
      amount_in_cents: task.money?.amountInCents ?? null,
      money_direction: task.money?.direction ?? null,
      envelope_id: task.money?.envelopeId ?? null,
      done_date: task.doneDate,
    });
  }
}
