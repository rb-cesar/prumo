import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { ApplicationError, NotFoundError } from "../helpers/application-error.ts";

/** O erro esperado vira a resposta com o motivo; o inesperado vai para o log, sem detalhes ao app. */
export function respondToError(error: Error, context: Context): Response {
  if (error instanceof ApplicationError) {
    return context.json({ reason: error.reason }, error instanceof NotFoundError ? 404 : 422);
  }
  // O próprio Hono recusa o que nem chega a ser um pedido, como um JSON quebrado.
  if (error instanceof HTTPException) {
    return context.json({ reason: "invalid-request" }, error.status);
  }
  console.error(error);
  return context.json({ reason: "unexpected-error" }, 500);
}
