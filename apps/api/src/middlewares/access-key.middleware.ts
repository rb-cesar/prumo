import { createMiddleware } from "hono/factory";
import type { AccessKeyService } from "../services/access-key.service.ts";

const BEARER_FORMAT = /^Bearer (\S+)$/;

/** Só deixa passar quem envia uma chave que vale, em `Authorization: Bearer <chave>`. */
export function requireAccessKey(accessKeyService: AccessKeyService) {
  return createMiddleware(async (context, next) => {
    const key = BEARER_FORMAT.exec(context.req.header("Authorization") ?? "")?.[1];
    if (key === undefined || !(await accessKeyService.isValid(key))) {
      return context.json({ reason: "invalid-access-key" }, 401);
    }
    await next();
  });
}
