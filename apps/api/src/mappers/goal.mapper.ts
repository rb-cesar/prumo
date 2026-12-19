import { type Goal, goalSchema } from "@prumo/shared/schemas/goal.schema";
import { type GoalModel, goalModel } from "../models/goal.model.ts";

/** Converte a meta da tabela para o código, e o contrário, conferindo o resultado. */
export class GoalMapper {
  fromDatabase(model: GoalModel): Goal {
    return goalSchema.parse({
      id: model.id,
      title: model.title,
      targetInCents: model.target_in_cents,
      initialSavedInCents: model.initial_saved_in_cents,
      dueDate: model.due_date,
    });
  }

  toDatabase(goal: Goal): GoalModel {
    return goalModel.parse({
      id: goal.id,
      title: goal.title,
      target_in_cents: goal.targetInCents,
      initial_saved_in_cents: goal.initialSavedInCents,
      due_date: goal.dueDate,
    });
  }
}
