import { z } from "zod";

/** A tabela `account_settings`, de uma linha só. */
export const accountSettingsModel = z.object({
  opening_balance_in_cents: z.number().int(),
});

export type AccountSettingsModel = z.infer<typeof accountSettingsModel>;
