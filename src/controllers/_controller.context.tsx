import { createContext, type ReactNode, useContext } from "react";
import type { IdGenerator } from "../helpers/ids";
import type { Clock } from "../infra/clock";
import type { ChatService } from "../services/chat.service";
import type { CycleReviewService } from "../services/cycle-review.service";
import type { CycleSettlementService } from "../services/cycle-settlement.service";
import type { EnvelopeService } from "../services/envelope.service";
import type { GoalService } from "../services/goal.service";
import type { OpeningBalanceService } from "../services/opening-balance.service";
import type { TaskService } from "../services/task.service";
import type { TaskStageChangeService } from "../services/task-stage-change.service";
import type { TransactionService } from "../services/transaction.service";

/** O mundo real, criado uma vez no `main.tsx`. Os testes entregam um fake no mesmo ponto. */
export type Services = {
  chatService: ChatService;
  cycleReviewService: CycleReviewService;
  cycleSettlementService: CycleSettlementService;
  envelopeService: EnvelopeService;
  goalService: GoalService;
  openingBalanceService: OpeningBalanceService;
  taskService: TaskService;
  taskStageChangeService: TaskStageChangeService;
  transactionService: TransactionService;
  clock: Clock;
  generateId: IdGenerator;
};

const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider({
  services,
  children,
}: {
  services: Services;
  children: ReactNode;
}) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServicesController(): Services {
  const services = useContext(ServicesContext);
  if (services === null) throw new Error("useServicesController fora do ServicesProvider.");
  return services;
}
