/** Pedaços de `data` que mais de um evento usa. */

import { z } from "zod";

export const titled = z.object({ title: z.string() });

export const edited = z.object({
  title: z.string(),
  /** Os nomes do que mudou; vazio no histórico antigo, que não os guardava. */
  fields: z.array(z.string()),
});

export const dueSchema = z.object({
  date: z.string().nullable(),
  time: z.string().nullable(),
});

export const moneySchema = z
  .object({ amountInCents: z.number().int(), direction: z.enum(["expense", "income"]) })
  .nullable();
