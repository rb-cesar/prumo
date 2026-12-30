import { z } from "zod";

export const profileSchema = z.object({
  /** Como a Yuna chama a pessoa; vazio enquanto ela não disse. */
  name: z.string().trim().max(60, "name-too-long"),
});

export type Profile = z.output<typeof profileSchema>;
