import { createContext, type ReactNode, useContext } from "react";
import type { AppActions } from "../actions/app-actions";
import type { IdGenerator } from "../helpers/ids";
import type { PlanDrafter } from "../infra/chat-engines/plan-drafter";
import type { Clock } from "../infra/clock";
import type { ChatRequestsRepository } from "../repositories/chat-requests";
import type { CyclesRepository } from "../repositories/cycles";
import type { TasksRepository } from "../repositories/tasks";
import type { TransactionsRepository } from "../repositories/transactions";
import type { GoalService } from "../services/goal.service";

/** O mundo real, criado uma vez no `main.tsx`. Os testes entregam um fake no mesmo ponto. */
export type Services = {
  actions: AppActions;
  chatRequests: ChatRequestsRepository;
  cycles: CyclesRepository;
  goalService: GoalService;
  planDrafter: PlanDrafter;
  tasks: TasksRepository;
  transactions: TransactionsRepository;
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
