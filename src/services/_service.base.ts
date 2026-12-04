import type { z } from "zod";
import { ValidationError } from "../helpers/application-error";

/** O que todo service tem. */
export abstract class ServiceBase {
  /** Confere a entrada pelo schema; a recusa leva o motivo do primeiro problema. */
  protected parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
    const parsed = schema.safeParse(input);
    if (parsed.success) return parsed.data;
    throw new ValidationError(parsed.error.issues[0]?.message ?? "invalid-input");
  }
}
