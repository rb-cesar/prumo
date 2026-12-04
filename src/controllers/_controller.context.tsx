import { createContext, type ReactNode, useContext } from "react";
import type { IdGenerator } from "../helpers/ids";
import type { PlanDrafter } from "../infra/chat-engines/plan-drafter";
import type { Clock } from "../infra/clock";
import type { ChatRequestsRepository } from "../repositories/chat-requests";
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
  chatRequests: ChatRequestsRepository;
  cycleReviewService: CycleReviewService;
  cycleSettlementService: CycleSettlementService;
  envelopeService: EnvelopeService;
  goalService: GoalService;
  openingBalanceService: OpeningBalanceService;
  planDrafter: PlanDrafter;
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

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (services === null) throw new Error("useServices fora do ServicesProvider.");
  return services;
}
