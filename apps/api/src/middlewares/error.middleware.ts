import type { Context } from "hono";
import { ApplicationError, NotFoundError } from "../helpers/application-error.ts";

/** O erro esperado vira a resposta com o motivo; o inesperado vai para o log, sem detalhes ao app. */
export function respondToError(error: Error, context: Context): Response {
  if (error instanceof ApplicationError) {
    return context.json({ reason: error.reason }, error instanceof NotFoundError ? 404 : 422);
  }
  console.error(error);
  return context.json({ reason: "unexpected-error" }, 500);
}
