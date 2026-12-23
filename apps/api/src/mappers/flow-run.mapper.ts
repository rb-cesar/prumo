import { type FlowRun, flowRunSchema } from "trama-engine";
import { type FlowRunModel, flowRunModel } from "../models/flow-run.model.ts";

export class FlowRunMapper {
  fromDatabase(model: FlowRunModel): FlowRun {
    return flowRunSchema.parse({
      id: model.id,
      flowId: model.flow_id,
      flowName: model.flow_name,
      diagram: model.diagram,
      taskId: model.task_id,
      status: model.status,
      startedAt: model.started_at.toISOString(),
    });
  }

  toDatabase(run: FlowRun): FlowRunModel {
    return flowRunModel.parse({
      id: run.id,
      flow_id: run.flowId,
      flow_name: run.flowName,
      diagram: run.diagram,
      task_id: run.taskId,
      status: run.status,
      started_at: new Date(run.startedAt),
    });
  }
}
