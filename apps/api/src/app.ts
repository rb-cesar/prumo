import { Hono } from "hono";
import { cors } from "hono/cors";
import type { AccessController } from "./controllers/access.controller.ts";
import type { ActivityController } from "./controllers/activity.controller.ts";
import type { ChatController } from "./controllers/chat.controller.ts";
import type { ConnectionController } from "./controllers/connection.controller.ts";
import type { FinanceController } from "./controllers/finance.controller.ts";
import type { FlowController } from "./controllers/flow.controller.ts";
import type { GitHubConnectionController } from "./controllers/github-connection.controller.ts";
import type { HealthController } from "./controllers/health.controller.ts";
import type { MilestoneController } from "./controllers/milestone.controller.ts";
import type { ProfileController } from "./controllers/profile.controller.ts";
import type { RoutineController } from "./controllers/routine.controller.ts";
import type { TaskController } from "./controllers/task.controller.ts";
import type { VoiceController } from "./controllers/voice.controller.ts";
import { requireAccessKey } from "./middlewares/access-key.middleware.ts";
import { runFlowsAfterWriting } from "./middlewares/automation.middleware.ts";
import { respondToError } from "./middlewares/error.middleware.ts";
import { accessRoutes } from "./routes/access.routes.ts";
import { activityRoutes } from "./routes/activity.routes.ts";
import { chatRoutes } from "./routes/chat.routes.ts";
import { connectionCallbackRoutes, connectionRoutes } from "./routes/connection.routes.ts";
import { financeRoutes } from "./routes/finance.routes.ts";
import { flowRoutes } from "./routes/flow.routes.ts";
import { gitHubConnectionRoutes } from "./routes/github-connection.routes.ts";
import { healthRoutes } from "./routes/health.routes.ts";
import { milestoneRoutes } from "./routes/milestone.routes.ts";
import { profileRoutes } from "./routes/profile.routes.ts";
import { routineRoutes } from "./routes/routine.routes.ts";
import { taskRoutes } from "./routes/task.routes.ts";
import { voiceRoutes } from "./routes/voice.routes.ts";
import type { AccessKeyService } from "./services/access-key.service.ts";
import type { AutomationService } from "./services/automation.service.ts";
import type { NewsService } from "./services/news.service.ts";

/** Tempo que o navegador guarda a resposta do CORS. */
const CORS_MAX_AGE_IN_SECONDS = 7200;

export type AppDependencies = {
  accessKeyService: AccessKeyService;
  automationService: AutomationService;
  newsService?: NewsService;
  healthController: HealthController;
  accessController: AccessController;
  activityController: ActivityController;
  financeController: FinanceController;
  taskController: TaskController;
  profileController: ProfileController;
  routineController: RoutineController;
  milestoneController: MilestoneController;
  chatController: ChatController;
  flowController: FlowController;
  voiceController: VoiceController;
  connectionController: ConnectionController;
  gitHubConnectionController: GitHubConnectionController;
};

/** A ordem importa: tudo depois de requireAccessKey pede a chave. */
export function createApp(dependencies: AppDependencies) {
  return new Hono()
    .onError(respondToError)
    .notFound((context) => context.json({ reason: "route-not-found" }, 404))
    .use(cors({ maxAge: CORS_MAX_AGE_IN_SECONDS }))
    .route("/", healthRoutes(dependencies.healthController))
    .route("/", connectionCallbackRoutes(dependencies.connectionController))
    .use(requireAccessKey(dependencies.accessKeyService))
    .use("/tasks/*", runFlowsAfterWriting(dependencies.automationService, dependencies.newsService))
    .use("/chat/*", runFlowsAfterWriting(dependencies.automationService, dependencies.newsService))
    .route("/", accessRoutes(dependencies.accessController))
    .route("/", activityRoutes(dependencies.activityController))
    .route("/", financeRoutes(dependencies.financeController))
    .route("/", taskRoutes(dependencies.taskController))
    .route("/", profileRoutes(dependencies.profileController))
    .route("/", routineRoutes(dependencies.routineController))
    .route("/", milestoneRoutes(dependencies.milestoneController))
    .route("/", chatRoutes(dependencies.chatController))
    .route("/", flowRoutes(dependencies.flowController))
    .route("/", voiceRoutes(dependencies.voiceController))
    .route("/", connectionRoutes(dependencies.connectionController))
    .route("/", gitHubConnectionRoutes(dependencies.gitHubConnectionController));
}

/** Usado pelo app para tipar o cliente. */
export type AppType = ReturnType<typeof createApp>;
