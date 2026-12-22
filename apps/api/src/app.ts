import { Hono } from "hono";
import { cors } from "hono/cors";
import type { AccessController } from "./controllers/access.controller.ts";
import type { ChatController } from "./controllers/chat.controller.ts";
import type { CycleController } from "./controllers/cycle.controller.ts";
import type { FinanceController } from "./controllers/finance.controller.ts";
import type { GoalController } from "./controllers/goal.controller.ts";
import type { HealthController } from "./controllers/health.controller.ts";
import type { HistoryController } from "./controllers/history.controller.ts";
import type { TaskController } from "./controllers/task.controller.ts";
import type { TransactionController } from "./controllers/transaction.controller.ts";
import { requireAccessKey } from "./middlewares/access-key.middleware.ts";
import { respondToError } from "./middlewares/error.middleware.ts";
import { accessRoutes } from "./routes/access.routes.ts";
import { chatRoutes } from "./routes/chat.routes.ts";
import { cycleRoutes } from "./routes/cycle.routes.ts";
import { financeRoutes } from "./routes/finance.routes.ts";
import { goalRoutes } from "./routes/goal.routes.ts";
import { healthRoutes } from "./routes/health.routes.ts";
import { historyRoutes } from "./routes/history.routes.ts";
import { taskRoutes } from "./routes/task.routes.ts";
import { transactionRoutes } from "./routes/transaction.routes.ts";
import type { AccessKeyService } from "./services/access-key.service.ts";

/** Tempo que o navegador guarda a resposta do CORS. */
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
  historyController: HistoryController;
  chatController: ChatController;
};

/** A ordem importa: tudo depois de requireAccessKey pede a chave. */
export function createApp(dependencies: AppDependencies) {
  return new Hono()
    .onError(respondToError)
    .notFound((context) => context.json({ reason: "route-not-found" }, 404))
    .use(cors({ maxAge: CORS_MAX_AGE_IN_SECONDS }))
    .route("/", healthRoutes(dependencies.healthController))
    .use(requireAccessKey(dependencies.accessKeyService))
    .route("/", accessRoutes(dependencies.accessController))
    .route("/", goalRoutes(dependencies.goalController))
    .route("/", financeRoutes(dependencies.financeController))
    .route("/", transactionRoutes(dependencies.transactionController))
    .route("/", taskRoutes(dependencies.taskController))
    .route("/", cycleRoutes(dependencies.cycleController))
    .route("/", historyRoutes(dependencies.historyController))
    .route("/", chatRoutes(dependencies.chatController));
}

/** Usado pelo app para tipar o cliente. */
export type AppType = ReturnType<typeof createApp>;
