import type { z } from "zod";
import type { SubjectKind } from "../model/event.ts";

/** Um especialista: sabe o formato do `data` de um tipo de evento e a frase que o conta. */
export type EventDefinition<Type extends string, Data extends z.ZodObject> = {
  type: Type;
  subject: SubjectKind;
  data: Data;
  describe(data: z.output<Data>): string;
};

export function defineEvent<const Type extends string, Data extends z.ZodObject>(
  definition: EventDefinition<Type, Data>,
): EventDefinition<Type, Data> {
  return definition;
}
