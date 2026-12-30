import { z } from "zod";

/** A agenda escolhida. O nome fica junto para a frase não depender de estar conectado. */
export const calendarChoiceSchema = z.object({ id: z.string(), name: z.string() });
