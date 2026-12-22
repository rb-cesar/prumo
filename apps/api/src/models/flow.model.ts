import { z } from "zod";

export const flowModel = z.object({
  id: z.uuid(),
  name: z.string(),
  diagram: z.json(),
  active_since: z.date().nullable(),
});

export type FlowModel = z.infer<typeof flowModel>;
