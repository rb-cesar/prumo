import { z } from "zod";

export const flowStepModel = z.object({
  id: z.string(),
  run_id: z.string(),
  node_id: z.string(),
  status: z.string(),
  input: z.json(),
  output: z.json(),
  port: z.string().nullable(),
  resume_at: z.date().nullable(),
  failure: z.string().nullable(),
  failure_detail: z.string().nullable(),
});

export type FlowStepModel = z.infer<typeof flowStepModel>;
