import { Hono } from "hono";
import type { HealthController } from "./controllers/health.controller.ts";
import { requireAccessKey } from "./middlewares/access-key.middleware.ts";
import { respondToError } from "./middlewares/error.middleware.ts";
import { healthRoutes } from "./routes/health.routes.ts";
import type { AccessKeyService } from "./services/access-key.service.ts";

export type AppDependencies = {
  accessKeyService: AccessKeyService;
  healthController: HealthController;
};

/** Os endereços da API, na ordem em que valem: o que vem depois de `requireAccessKey` pede a chave. */
export function createApp({ accessKeyService, healthController }: AppDependencies) {
  return new Hono()
    .onError(respondToError)
    .notFound((context) => context.json({ reason: "route-not-found" }, 404))
    .route("/", healthRoutes(healthController))
    .use(requireAccessKey(accessKeyService));
}

/** Os endereços e os formatos, para o cliente do app conferir pelo TypeScript. */
export type AppType = ReturnType<typeof createApp>;
