import { describe, expect, it } from "vitest";
import type { Goal } from "@/schemas/goal.schema";
import {
  goalDueText,
  goalPercentText,
  goalSavedText,
  goalTimeLeftText,
} from "./goal-progress-display";

const today = "2026-11-13";

const trip: Goal = {
  id: "trip",
  title: "Viagem",
  targetInCents: 500000,
  initialSavedInCents: 0,
  dueDate: "2027-02-21",
};

const dueIn = (daysLeft: number, dueDate: string) => ({ goal: { ...trip, dueDate }, daysLeft });

describe("textos da meta: guardado", () => {
  it("mostra quanto foi guardado do alvo", () => {
    expect(goalSavedText({ goal: trip, savedInCents: 195000 })).toBe("R$ 1.950,00 de R$ 5.000,00");
  });

  it("mostra a porcentagem arredondada", () => {
    expect(goalPercentText({ ratio: 0.333334 })).toBe("33%");
    expect(goalPercentText({ ratio: 1 })).toBe("100%");
    expect(goalPercentText({ ratio: 0 })).toBe("0%");
  });
});

describe("textos da meta: prazo (BR-M05)", () => {
  it.each([
    [-3, "prazo vencido"],
    [0, "vence hoje"],
    [1, "faltam 1 dia"],
    [59, "faltam 59 dias"],
    [60, "faltam 2 meses"],
    [304, "faltam 10 meses"],
  ])("com prazo em %s dias diz %s", (days, text) => {
    expect(goalTimeLeftText(days)).toBe(text);
  });

  it("junta o dia do prazo e o que falta", () => {
    expect(goalDueText(dueIn(5, "2026-11-18"), today)).toBe("até qua, 18 nov · faltam 5 dias");
    expect(goalDueText(dueIn(1, "2026-11-14"), today)).toBe("até amanhã · faltam 1 dia");
    expect(goalDueText(dueIn(0, today), today)).toBe("vence hoje");
  });
});
