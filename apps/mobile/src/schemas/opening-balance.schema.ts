/** Saldo inicial da conta (doc/business-rules/finances.md, BR-F05). */

import { nonNegativeCentsSchema } from "@prumo/shared/schemas/_schema.base";
import { z } from "zod";

/** Em centavos: pode ser zero, nunca negativo. */
export const openingBalanceSchema = nonNegativeCentsSchema("invalid-amount");

export type OpeningBalanceRefusal = "invalid-amount";

export const openingBalanceRowSchema = z.object({ opening_balance_in_cents: z.number().int() });
