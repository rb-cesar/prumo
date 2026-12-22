import { type FlowNotice, flowNoticeSchema } from "@prumo/shared/schemas/flow.schema";
import { type FlowNoticeModel, flowNoticeModel } from "../models/flow-notice.model.ts";

export class FlowNoticeMapper {
  fromDatabase(model: FlowNoticeModel): FlowNotice {
    return flowNoticeSchema.parse({
      id: model.id,
      text: model.text,
      showAt: model.show_at?.toISOString() ?? null,
    });
  }

  toDatabase(notice: FlowNotice): FlowNoticeModel {
    return flowNoticeModel.parse({
      id: notice.id,
      text: notice.text,
      show_at: notice.showAt === null ? null : new Date(notice.showAt),
    });
  }
}
