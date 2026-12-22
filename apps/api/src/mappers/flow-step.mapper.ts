import { type FlowStep, flowStepSchema } from "trama-engine";
import { type FlowStepModel, flowStepModel } from "../models/flow-step.model.ts";

export class FlowStepMapper {
  fromDatabase(model: FlowStepModel): FlowStep {
    return flowStepSchema.parse({
      id: model.id,
      runId: model.run_id,
      nodeId: model.node_id,
      status: model.status,
      input: model.input,
      output: model.output,
      port: model.port,
      resumeAt: model.resume_at?.toISOString() ?? null,
      failure: model.failure,
      failureDetail: model.failure_detail,
    });
  }

  toDatabase(step: FlowStep): FlowStepModel {
    return flowStepModel.parse({
      id: step.id,
      run_id: step.runId,
      node_id: step.nodeId,
      status: step.status,
      input: step.input,
      output: step.output,
      port: step.port,
      resume_at: step.resumeAt === null ? null : new Date(step.resumeAt),
      failure: step.failure,
      failure_detail: step.failureDetail,
    });
  }
}
