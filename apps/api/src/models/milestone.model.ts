import { z } from "zod";

export const milestoneModel = z.object({
  id: z.uuid(),
  title: z.string(),
  due_date: z.iso.date().nullable(),
  closed_date: z.iso.date().nullable(),
});

export type MilestoneModel = z.infer<typeof milestoneModel>;
