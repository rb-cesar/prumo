/* Dados de exemplo de metas, gravados no banco de teste. */

import { vi } from "vitest";
import { SqliteGoalRepository } from "@/repositories/goal.repository";
import { SqliteTransactionRepository } from "@/repositories/transaction.repository";
import type { Goal } from "@/schemas/goal.schema";

export const today = "2026-11-13";

export const dentist: Goal = {
  id: "dentist",
  title: "Dentista",
  targetInCents: 80000,
  initialSavedInCents: 0,
  dueDate: "2026-12-13",
};

export const trip: Goal = {
  id: "trip",
  title: "Viagem de julho",
  targetInCents: 500000,
  initialSavedInCents: 180000,
  dueDate: "2027-06-30",
};

/** Para o relógio do app num dia. Só a data é simulada: as esperas do teste continuam valendo. */
export function freezeDay(day: string = today): void {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${day}T12:00:00`));
}

export async function seedGoals(goals: readonly Goal[]): Promise<void> {
  const repository = new SqliteGoalRepository();
  for (const goal of goals) await repository.save(goal);
}

export const savedGoals = () => new SqliteGoalRepository().list();

export const savedTransactions = () => new SqliteTransactionRepository().list();
