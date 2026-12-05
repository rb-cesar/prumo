import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/inter";
import "./app/styles/globals.css";
import "./app/styles/components.css";
import { Capacitor } from "@capacitor/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/app";
import { ServicesProvider } from "./controllers/_controller.context";
import { generateId } from "./helpers/ids";
import { ChatEngineChoice, DEVICE_MODEL_PATH } from "./infra/chat-engines/chat-engine";
import { LlamaEngine, loadLlamaFromPlugin } from "./infra/chat-engines/llama-engine";
import { LlamaServerEngine } from "./infra/chat-engines/llama-server-engine";
import { ModelPlanDrafter } from "./infra/chat-engines/model-plan-drafter";
import type { PlanDrafter } from "./infra/chat-engines/plan-drafter";
import { RulesPlanDrafter } from "./infra/chat-engines/rules-plan-drafter";
import { bundledMigrations } from "./infra/database/bundled-migrations";
import { openDeviceDatabase } from "./infra/database/device-database";
import { MigrationRunner } from "./infra/database/migration-runner";
import { SystemClock } from "./infra/system-clock";
import { SqliteChatRequestRepository } from "./repositories/chat-request.repository";
import { SqliteCycleClosingRepository } from "./repositories/cycle-closing.repository";
import { SqliteCycleReviewRepository } from "./repositories/cycle-review.repository";
import { SqliteEnvelopeRepository } from "./repositories/envelope.repository";
import { SqliteGoalRepository } from "./repositories/goal.repository";
import { SqliteOpeningBalanceRepository } from "./repositories/opening-balance.repository";
import { SqliteTaskRepository } from "./repositories/task.repository";
import { SqliteTransactionRepository } from "./repositories/transaction.repository";
import { ChatService } from "./services/chat.service";
import { CycleReviewService } from "./services/cycle-review.service";
import { CycleSettlementService } from "./services/cycle-settlement.service";
import { EnvelopeService } from "./services/envelope.service";
import { GoalService } from "./services/goal.service";
import { OpeningBalanceService } from "./services/opening-balance.service";
import { TaskService } from "./services/task.service";
import { TaskStageChangeService } from "./services/task-stage-change.service";
import { TransactionService } from "./services/transaction.service";

/**
 * O modelo treinado só entra quando pedido: na APK de teste, gerada com VITE_CHAT_ENGINE=modelo, ou no
 * navegador do PC, com VITE_CHAT_ENGINE=servidor e o `llama-server` aberto.
 */
function createChatPlanDrafter(): PlanDrafter {
  const platform = Capacitor.getPlatform();
  const engine = new ChatEngineChoice({
    requestedEngine: import.meta.env.VITE_CHAT_ENGINE,
    platform,
  }).engine;
  if (engine === "rules") return new RulesPlanDrafter();
  const modelEngine =
    platform === "android"
      ? new LlamaEngine({ modelPath: DEVICE_MODEL_PATH, loadModel: loadLlamaFromPlugin })
      : new LlamaServerEngine({ baseUrl: import.meta.env.VITE_LLAMA_SERVER_URL });
  return new ModelPlanDrafter(modelEngine);
}

/** Único lugar que liga o mundo real: abre o banco, roda as migrações e entrega os serviços às telas. */
async function start(rootElement: HTMLElement): Promise<void> {
  const systemClock = new SystemClock();
  const root = createRoot(rootElement);
  try {
    const database = await openDeviceDatabase();
    await new MigrationRunner(database).run(bundledMigrations);
    const envelopeRepository = new SqliteEnvelopeRepository(database);
    const transactionService = new TransactionService(
      new SqliteTransactionRepository(database, systemClock),
      envelopeRepository,
      systemClock,
    );
    const taskRepository = new SqliteTaskRepository(database, systemClock);
    const taskService = new TaskService(taskRepository, systemClock);
    const services = {
      chatService: new ChatService(
        new SqliteChatRequestRepository(database, systemClock),
        createChatPlanDrafter(),
        transactionService,
        taskService,
        systemClock,
        generateId,
      ),
      cycleReviewService: new CycleReviewService(
        new SqliteCycleReviewRepository(database, systemClock),
        systemClock,
      ),
      cycleSettlementService: new CycleSettlementService(
        taskRepository,
        new SqliteCycleClosingRepository(database, systemClock),
        taskService,
        systemClock,
      ),
      envelopeService: new EnvelopeService(envelopeRepository),
      goalService: new GoalService(
        new SqliteGoalRepository(database, systemClock),
        transactionService,
        systemClock,
      ),
      openingBalanceService: new OpeningBalanceService(
        new SqliteOpeningBalanceRepository(database, systemClock),
      ),
      taskService,
      taskStageChangeService: new TaskStageChangeService(
        taskRepository,
        transactionService,
        systemClock,
      ),
      transactionService,
      clock: systemClock,
      generateId,
    };
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    root.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <ServicesProvider services={services}>
            <App />
          </ServicesProvider>
        </QueryClientProvider>
      </StrictMode>,
    );
  } catch (error) {
    console.error(error);
    root.render(
      <main className="p-4">
        <h1 className="font-display text-app-title">Prumo</h1>
        <p className="text-small text-ink-2">Não foi possível abrir os dados do app.</p>
      </main>,
    );
  }
}

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("Elemento #root não encontrado em index.html.");
}
void start(rootElement);
