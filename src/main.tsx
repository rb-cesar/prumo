import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/inter";
import "./app/styles/globals.css";
import "./app/styles/components.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/app";
import { ServicesProvider } from "./controllers/_controller.context";
import { generateId } from "./helpers/ids";
import { appDatabase } from "./infra/database/app-database";
import { SystemClock } from "./infra/system-clock";
import { ChatService } from "./services/chat.service";
import { CycleReviewService } from "./services/cycle-review.service";
import { CycleSettlementService } from "./services/cycle-settlement.service";
import { EnvelopeService } from "./services/envelope.service";
import { GoalService } from "./services/goal.service";
import { OpeningBalanceService } from "./services/opening-balance.service";
import { TaskService } from "./services/task.service";
import { TaskStageChangeService } from "./services/task-stage-change.service";
import { TransactionService } from "./services/transaction.service";

/** Abre o banco antes de desenhar o app: se ele não abrir, a pessoa é avisada. */
async function start(rootElement: HTMLElement): Promise<void> {
  const root = createRoot(rootElement);
  try {
    await appDatabase.open();
    const services = {
      chatService: new ChatService(),
      cycleReviewService: new CycleReviewService(),
      cycleSettlementService: new CycleSettlementService(),
      envelopeService: new EnvelopeService(),
      goalService: new GoalService(),
      openingBalanceService: new OpeningBalanceService(),
      taskService: new TaskService(),
      taskStageChangeService: new TaskStageChangeService(),
      transactionService: new TransactionService(),
      clock: new SystemClock(),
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
