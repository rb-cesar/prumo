import { z } from "zod";

/** Tem uma linha só. */
export const accountSettingsModel = z.object({
  opening_balance_in_cents: z.number().int().nullable(),
});

export type AccountSettingsModel = z.infer<typeof accountSettingsModel>;
