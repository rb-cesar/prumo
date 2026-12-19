import { z } from "zod";

/** Por que a chave de acesso não foi aceita. */
export type AccessRefusal = "invalid-access-key";

/** A chave de acesso como foi colada. Aqui só se vê o formato: quem sabe se ela vale é a API. */
export const accessKeySchema = z
  .string()
  .trim()
  .regex(/^prumo_[\w-]+$/, "invalid-access-key" satisfies AccessRefusal);
