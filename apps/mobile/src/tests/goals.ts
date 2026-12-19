/* Metas de exemplo, como a API as devolve. */

import type { GoalListResponse, GoalResponse } from "@prumo/shared/schemas/goal.schema";
import { today } from "./freeze-day";

export const dentist: GoalResponse = {
  id: "5a2f1c7e-9a3b-4a53-8f0c-6f8f5b0f7a22",
  title: "Dentista",
  targetInCents: 80000,
  dueDate: "2026-12-13",
  savedInCents: 0,
  isCompleted: false,
  ratio: 0,
  horizon: "short",
  daysLeft: 30,
  pace: { period: "week", amountInCents: 18700 },
};

export const trip: GoalResponse = {
  id: "0b7d6f0e-5c52-4a39-9d4f-0d7b3a1f2c11",
  title: "Viagem de julho",
  targetInCents: 500000,
  dueDate: "2027-06-30",
  savedInCents: 180000,
  isCompleted: false,
  ratio: 0.36,
  horizon: "long",
  daysLeft: 229,
  pace: { period: "month", amountInCents: 40000 },
};

/** A resposta de `GET /goals` com estas metas; a primeira fica em foco. */
export function goalListOf(
  goals: GoalResponse[],
  overrides: Partial<GoalListResponse> = {},
): GoalListResponse {
  const [first] = goals;
  return {
    today,
    initialHorizon: first?.horizon ?? "short",
    focus: first === undefined ? { status: "no-goals" } : { status: "in-focus", goal: first },
    goals,
    ...overrides,
  };
}
