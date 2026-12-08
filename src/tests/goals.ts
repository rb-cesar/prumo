/* Metas de exemplo. */

import type { Goal } from "@/schemas/goal.schema";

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
