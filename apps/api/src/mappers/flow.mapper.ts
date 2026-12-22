import { type Flow, flowSchema } from "trama-engine";
import { type FlowModel, flowModel } from "../models/flow.model.ts";

export class FlowMapper {
  fromDatabase(model: FlowModel): Flow {
    return flowSchema.parse({
      id: model.id,
      name: model.name,
      diagram: model.diagram,
      activeSince: model.active_since?.toISOString() ?? null,
    });
  }

  toDatabase(flow: Flow): FlowModel {
    return flowModel.parse({
      id: flow.id,
      name: flow.name,
      diagram: flow.diagram,
      active_since: flow.activeSince === null ? null : new Date(flow.activeSince),
    });
  }
}
