/** Saldo inicial da conta (doc/business-rules/finances.md, BR-F05). */

import { z } from "zod";
import { nonNegativeCentsSchema } from "./_schema.base";

/** Em centavos: pode ser zero, nunca negativo. */
export const openingBalanceSchema = nonNegativeCentsSchema("invalid-amount");

export type OpeningBalanceRefusal = "invalid-amount";

export const openingBalanceRowSchema = z.object({ opening_balance_in_cents: z.number().int() });
