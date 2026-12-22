import { z } from "zod";

export const flowNoticeModel = z.object({
  id: z.string(),
  text: z.string(),
  show_at: z.date().nullable(),
});

export type FlowNoticeModel = z.infer<typeof flowNoticeModel>;
