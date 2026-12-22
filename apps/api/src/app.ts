import { Hono } from "hono";
import { cors } from "hono/cors";
import type { AccessController } from "./controllers/access.controller.ts";
import type { CycleController } from "./controllers/cycle.controller.ts";
import type { FinanceController } from "./controllers/finance.controller.ts";
import type { GoalController } from "./controllers/goal.controller.ts";
import type { HealthController } from "./controllers/health.controller.ts";
import type { TaskController } from "./controllers/task.controller.ts";
import type { TransactionController } from "./controllers/transaction.controller.ts";
import { requireAccessKey } from "./middlewares/access-key.middleware.ts";
import { respondToError } from "./middlewares/error.middleware.ts";
import { accessRoutes } from "./routes/access.routes.ts";
import { cycleRoutes } from "./routes/cycle.routes.ts";
import { financeRoutes } from "./routes/finance.routes.ts";
import { goalRoutes } from "./routes/goal.routes.ts";
import { healthRoutes } from "./routes/health.routes.ts";
import { taskRoutes } from "./routes/task.routes.ts";
import { transactionRoutes } from "./routes/transaction.routes.ts";
import type { AccessKeyService } from "./services/access-key.service.ts";

/** Por quantos segundos o navegador lembra que o app pode chamar a API, sem perguntar de novo. */
const CORS_MAX_AGE_IN_SECONDS = 7200;

export type AppDependencies = {
  accessKeyService: AccessKeyService;
  healthController: HealthController;
  accessController: AccessController;
  goalController: GoalController;
  financeController: FinanceController;
  transactionController: TransactionController;
  taskController: TaskController;
  cycleController: CycleController;
};

/** Os endereços da API, na ordem em que valem: o que vem depois de `requireAccessKey` pede a chave. */
export function createApp(dependencies: AppDependencies) {
  return (
    new Hono()
      .onError(respondToError)
      .notFound((context) => context.json({ reason: "route-not-found" }, 404))
      // Aceita qualquer origem: quem protege é a chave, que uma página de outro não tem.
      .use(cors({ maxAge: CORS_MAX_AGE_IN_SECONDS }))
      .route("/", healthRoutes(dependencies.healthController))
      .use(requireAccessKey(dependencies.accessKeyService))
      .route("/", accessRoutes(dependencies.accessController))
      .route("/", goalRoutes(dependencies.goalController))
      .route("/", financeRoutes(dependencies.financeController))
      .route("/", transactionRoutes(dependencies.transactionController))
      .route("/", taskRoutes(dependencies.taskController))
      .route("/", cycleRoutes(dependencies.cycleController))
  );
}

/** Os endereços e os formatos, para o cliente do app conferir pelo TypeScript. */
export type AppType = ReturnType<typeof createApp>;
