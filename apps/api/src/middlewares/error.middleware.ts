import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { ApplicationError, NotFoundError } from "../helpers/application-error.ts";

/** Erro inesperado vai para o log, sem detalhe na resposta. */
export function respondToError(error: Error, context: Context): Response {
  if (error instanceof ApplicationError) {
    return context.json({ reason: error.reason }, error instanceof NotFoundError ? 404 : 422);
  }
  // Do próprio Hono, como JSON inválido.
  if (error instanceof HTTPException) {
    return context.json({ reason: "invalid-request" }, error.status);
  }
  console.error(error);
  return context.json({ reason: "unexpected-error" }, 500);
}
