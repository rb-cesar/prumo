import type { z } from "zod";
import { parseWith } from "../schemas/_schema.base";

/** O que todo service tem. */
export abstract class ServiceBase {
  /** Confere a entrada pelo schema; a recusa leva o motivo do primeiro problema. */
  protected parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
    return parseWith(schema, input);
  }
}
