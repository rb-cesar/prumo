/* Metas e aportes de exemplo. */

import type { Goal } from "@prumo/shared/schemas/goal.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";

/** O "hoje" dos testes de metas: uma sexta-feira. */
export const today = "2026-11-13";

export const trip: Goal = {
  id: "0b7d6f0e-5c52-4a39-9d4f-0d7b3a1f2c11",
  title: "Viagem de julho",
  targetInCents: 500000,
  initialSavedInCents: 180000,
  dueDate: "2027-06-30",
};

export const dentist: Goal = {
  id: "5a2f1c7e-9a3b-4a53-8f0c-6f8f5b0f7a22",
  title: "Dentista",
  targetInCents: 80000,
  initialSavedInCents: 0,
  dueDate: "2026-12-20",
};

/** Um aporte de hoje na meta. */
export function contributionTo(goalId: string | null, amountInCents: number): Transaction {
  return {
    id: crypto.randomUUID(),
    kind: "saving",
    description: "Aporte",
    amountInCents,
    date: today,
    envelopeId: null,
    goalId,
    taskId: null,
  };
}
