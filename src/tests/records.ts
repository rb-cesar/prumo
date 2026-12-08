/* Grava e lê registros no banco de teste, pelos mesmos repositórios do app. */

import { SqliteGoalRepository } from "@/repositories/goal.repository";
import { SqliteTaskRepository } from "@/repositories/task.repository";
import { SqliteTransactionRepository } from "@/repositories/transaction.repository";
import type { Goal } from "@/schemas/goal.schema";
import type { Task } from "@/schemas/task.schema";

export async function seedGoals(goals: readonly Goal[]): Promise<void> {
  const repository = new SqliteGoalRepository();
  for (const goal of goals) await repository.save(goal);
}

export async function seedTasks(tasks: readonly Task[]): Promise<void> {
  const repository = new SqliteTaskRepository();
  for (const task of tasks) await repository.save(task);
}

export const savedGoals = () => new SqliteGoalRepository().list();

export const savedTasks = () => new SqliteTaskRepository().list();

export const savedTransactions = () => new SqliteTransactionRepository().list();
