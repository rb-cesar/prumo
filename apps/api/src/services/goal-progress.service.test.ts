import type { Goal } from "@prumo/shared/schemas/goal.schema";
import { describe, expect, it } from "vitest";
import { contributionTo, dentist, trip } from "../tests/goals.ts";
import { GoalProgressService } from "./goal-progress.service.ts";

const service = new GoalProgressService();
const emptyTrip: Goal = { ...trip, initialSavedInCents: 0 };
const save = (amountInCents: number) => contributionTo(trip.id, amountInCents);

describe("GoalProgressService (BR-M02)", () => {
  it("soma o valor inicial e os aportes desta meta, e ignora os de outras", () => {
    const progress = service.of(trip, [
      save(10000),
      save(5000),
      contributionTo(dentist.id, 99999),
      contributionTo(null, 77777),
    ]);

    expect(progress.savedInCents).toBe(195000);
  });

  it("não conta gasto nem entrada, mesmo que apontem para a meta", () => {
    expect(service.of(emptyTrip, [{ ...save(90000), kind: "income" }]).savedInCents).toBe(0);
  });

  it("está concluída quando o guardado alcança o alvo, e a falta nunca é negativa", () => {
    const of = (amountInCents: number) => service.of(emptyTrip, [save(amountInCents)]);

    expect(of(499999)).toMatchObject({ isCompleted: false, remainingInCents: 1 });
    expect(of(500000)).toMatchObject({ isCompleted: true, remainingInCents: 0 });
    expect(of(600000)).toMatchObject({ isCompleted: true, remainingInCents: 0 });
  });

  it("o valor inicial maior que o alvo já conclui a meta", () => {
    expect(service.of({ ...trip, initialSavedInCents: 800000 }, []).isCompleted).toBe(true);
  });

  it("a proporção do guardado vai de 0 a 1", () => {
    expect(service.of(emptyTrip, []).ratio).toBe(0);
    expect(service.of(emptyTrip, [save(125000)]).ratio).toBe(0.25);
    expect(service.of(emptyTrip, [save(900000)]).ratio).toBe(1);
  });
});
