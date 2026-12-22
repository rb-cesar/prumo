import { zValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import type { ZodType } from "zod";
import { ValidationError } from "../helpers/application-error.ts";

/** Recusa com o motivo do primeiro erro. */
export function validateRequest<Target extends keyof ValidationTargets, Schema extends ZodType>(
  target: Target,
  schema: Schema,
) {
  return zValidator(target, schema, (result) => {
    if (!result.success) {
      throw new ValidationError(result.error.issues[0]?.message ?? "invalid-request");
    }
  });
}
