/* Grava e lê registros no banco de teste, pelos mesmos repositórios do app. */

import { onTestFinished, vi } from "vitest";
import { SqliteChatRequestRepository } from "@/repositories/chat-request.repository";
import { SqliteCycleClosingRepository } from "@/repositories/cycle-closing.repository";
import { SqliteCycleReviewRepository } from "@/repositories/cycle-review.repository";
import { SqliteGoalRepository } from "@/repositories/goal.repository";
import { SqliteOpeningBalanceRepository } from "@/repositories/opening-balance.repository";
import { SqliteTaskRepository } from "@/repositories/task.repository";
import { SqliteTransactionRepository } from "@/repositories/transaction.repository";
import type { CycleReview } from "@/schemas/cycle-review.schema";
import type { Goal } from "@/schemas/goal.schema";
import type { Task } from "@/schemas/task.schema";
import type { Transaction } from "@/schemas/transaction.schema";
import { testAppDatabase } from "./test-app-database";

export async function seedGoals(goals: readonly Goal[]): Promise<void> {
  const repository = new SqliteGoalRepository();
  for (const goal of goals) await repository.save(goal);
}

export async function seedTasks(tasks: readonly Task[]): Promise<void> {
  const repository = new SqliteTaskRepository();
  for (const task of tasks) await repository.save(task);
}

/** Os envelopes dos lançamentos têm de ser os que o app já traz (por exemplo, `groceries`). */
export async function seedTransactions(transactions: readonly Transaction[]): Promise<void> {
  await new SqliteTransactionRepository().saveAll(transactions);
}

export async function seedOpeningBalance(amountInCents: number): Promise<void> {
  await new SqliteOpeningBalanceRepository().save(amountInCents);
}

export const savedOpeningBalance = () => new SqliteOpeningBalanceRepository().get();

export async function seedReviews(reviews: readonly CycleReview[]): Promise<void> {
  const repository = new SqliteCycleReviewRepository();
  for (const review of reviews) await repository.save(review);
}

export const savedClosings = () => new SqliteCycleClosingRepository().list();

export const savedReviews = () => new SqliteCycleReviewRepository().list();

export const savedGoals = () => new SqliteGoalRepository().list();

export const savedTasks = () => new SqliteTaskRepository().list();

export const savedTransactions = () => new SqliteTransactionRepository().list();

export const savedChatRequests = () => new SqliteChatRequestRepository().list();

/** Faz falhar toda gravação numa tabela, até o fim do teste. */
export function breakWrites(table: "tasks" | "transactions" | "chat_requests"): void {
  const run = testAppDatabase.run.bind(testAppDatabase);
  const writesToTable = new RegExp(`(INTO|UPDATE) ${table}\\b`);
  const spy = vi.spyOn(testAppDatabase, "run").mockImplementation(async (sql, parameters) => {
    if (writesToTable.test(sql)) throw new Error("banco indisponível");
    await run(sql, parameters);
  });
  onTestFinished(() => spy.mockRestore());
}
