import { renderHookWithServices } from "@/app/render-with-services.test-helpers";
import { FixedClock } from "@/infra/fixed-clock";
import {
  type EnvelopeRepository,
  InMemoryEnvelopeRepository,
} from "@/repositories/envelope.repository";
import {
  InMemoryOpeningBalanceRepository,
  type OpeningBalanceRepository,
} from "@/repositories/opening-balance.repository";
import { InMemoryTaskRepository, type TaskRepository } from "@/repositories/task.repository";
import {
  InMemoryTransactionRepository,
  type TransactionRepository,
} from "@/repositories/transaction.repository";
import { envelopeSchema } from "@/schemas/envelope.schema";
import { newTransactionSchema, type Transaction } from "@/schemas/transaction.schema";
import { EnvelopeService } from "@/services/envelope.service";
import { OpeningBalanceService } from "@/services/opening-balance.service";
import { TaskService } from "@/services/task.service";
import { TaskStageChangeService } from "@/services/task-stage-change.service";
import { TransactionService } from "@/services/transaction.service";

export const today = "2026-11-13";

const housing = envelopeSchema.parse({
  id: "housing",
  name: "Moradia",
  budgetInCents: 220000,
  isFixed: true,
});
const groceries = envelopeSchema.parse({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

/** Onde o teste olha o que foi gravado. */
export type FinanceRepositories = {
  transactions: TransactionRepository;
  envelopes: EnvelopeRepository;
  openingBalance: OpeningBalanceRepository;
};

type FinanceSeed = { transactions?: Transaction[]; openingBalanceInCents?: number };

function financeServices(repositories: FinanceRepositories, clock: FixedClock) {
  const transactionService = new TransactionService(
    repositories.transactions,
    repositories.envelopes,
    clock,
  );
  return {
    transactionService,
    envelopeService: new EnvelopeService(repositories.envelopes),
    openingBalanceService: new OpeningBalanceService(repositories.openingBalance),
  };
}

/** Roda um hook das Finanças com os repositórios do teste; os ids saem "new-1", "new-2"… */
export function renderMoneyHook<Result>(
  hook: () => Result,
  repositories: FinanceRepositories,
  tasks: TaskRepository = new InMemoryTaskRepository(),
) {
  let nextId = 1;
  const clock = new FixedClock(today);
  const finance = financeServices(repositories, clock);
  return renderHookWithServices(hook, {
    ...finance,
    taskService: new TaskService(tasks, clock),
    taskStageChangeService: new TaskStageChangeService(tasks, finance.transactionService, clock),
    clock,
    generateId: () => `new-${nextId++}`,
  });
}

export function fakeRepositories(seed: FinanceSeed = {}) {
  return {
    transactions: new InMemoryTransactionRepository(seed.transactions),
    envelopes: new InMemoryEnvelopeRepository([housing, groceries]),
    openingBalance: new InMemoryOpeningBalanceRepository(seed.openingBalanceInCents),
  };
}

export function createFailingRepositories(): FinanceRepositories {
  const fail = async () => {
    throw new Error("banco indisponível");
  };
  return {
    transactions: { list: fail, save: fail, saveAll: fail, remove: fail, removeOfTask: fail },
    envelopes: { list: fail },
    openingBalance: { get: fail, save: fail },
  };
}

export const buyGroceries = newTransactionSchema.parse({
  id: "tx-1",
  kind: "expense",
  amountInCents: 55000,
  date: today,
  description: "Supermercado",
  envelopeId: "groceries",
});
