import { z } from "zod";
import { ValidationError } from "../helpers/application-error";
import { isValidIsoDate } from "../helpers/iso-date";

/*
 * Os formatos que vários schemas usam. `reason` é o motivo que a recusa leva até a tela.
 */

/** Texto que não pode ficar em branco; sai sem os espaços das pontas. */
export const requiredTextSchema = (reason: string) =>
  z.string({ error: reason }).trim().min(1, reason);

/** Um dia `AAAA-MM-DD` que existe no calendário. */
export const isoDateSchema = (reason: string) =>
  z.string({ error: reason }).refine(isValidIsoDate, reason);

/** Dinheiro em centavos inteiros, maior que zero. */
export const positiveCentsSchema = (reason: string) =>
  z.number({ error: reason }).int(reason).positive(reason);

/** Dinheiro em centavos inteiros, zero ou mais. */
export const nonNegativeCentsSchema = (reason: string) =>
  z.number({ error: reason }).int(reason).nonnegative(reason);

/** Confere a entrada pelo schema; a recusa leva o motivo do primeiro problema. */
export function parseWith<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): z.output<Schema> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new ValidationError(parsed.error.issues[0]?.message ?? "invalid-input");
}
