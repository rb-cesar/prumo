import { z } from "zod";

export type AccessRefusal = "invalid-access-key";

/** Só o formato. Se a chave vale, quem diz é a API. */
export const accessKeySchema = z
  .string()
  .trim()
  .regex(/^prumo_[\w-]+$/, "invalid-access-key" satisfies AccessRefusal);
