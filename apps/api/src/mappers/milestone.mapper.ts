import { type Milestone, milestoneSchema } from "@prumo/shared/schemas/milestone.schema";
import { type MilestoneModel, milestoneModel } from "../models/milestone.model.ts";

export class MilestoneMapper {
  fromDatabase(model: MilestoneModel): Milestone {
    return milestoneSchema.parse({
      id: model.id,
      title: model.title,
      dueDate: model.due_date,
      closedDate: model.closed_date,
    });
  }

  toDatabase(milestone: Milestone): MilestoneModel {
    return milestoneModel.parse({
      id: milestone.id,
      title: milestone.title,
      due_date: milestone.dueDate,
      closed_date: milestone.closedDate,
    });
  }
}
