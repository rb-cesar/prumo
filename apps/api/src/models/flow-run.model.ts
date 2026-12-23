import { z } from "zod";

export const flowRunModel = z.object({
  id: z.string(),
  flow_id: z.uuid(),
  flow_name: z.string(),
  diagram: z.json(),
  task_id: z.uuid().nullable(),
  status: z.string(),
  started_at: z.date(),
});

export type FlowRunModel = z.infer<typeof flowRunModel>;
