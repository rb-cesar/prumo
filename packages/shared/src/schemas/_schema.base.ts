import { z } from "zod";
import { isValidIsoDate } from "../helpers/iso-date.ts";

/* reason é o motivo devolvido na recusa. */

/** Texto que não pode ficar em branco; sai sem os espaços das pontas. */
export const requiredTextSchema = (reason: string) =>
  z.string({ error: reason }).trim().min(1, reason);

/** Um dia `AAAA-MM-DD` que existe no calendário. */
export const isoDateSchema = (reason: string) =>
  z.string({ error: reason }).refine(isValidIsoDate, reason);

/** De 00:00 a 23:59, com dois dígitos em cada parte. */
const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Um horário do dia, `HH:MM` em 24 horas. */
export const timeOfDaySchema = (reason: string) =>
  z.string({ error: reason }).regex(TIME_OF_DAY, reason);

/** Dinheiro em centavos inteiros, maior que zero. */
export const positiveCentsSchema = (reason: string) =>
  z.number({ error: reason }).int(reason).positive(reason);

/** Dinheiro em centavos inteiros, zero ou mais. */
export const nonNegativeCentsSchema = (reason: string) =>
  z.number({ error: reason }).int(reason).nonnegative(reason);
