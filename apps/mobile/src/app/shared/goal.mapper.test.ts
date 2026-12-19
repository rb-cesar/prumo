import { describe, expect, it } from "vitest";
import { goalMapper } from "./goal.mapper";

const today = "2026-11-13";

describe("goalMapper: guardado", () => {
  it("mostra quanto foi guardado do alvo", () => {
    expect(goalMapper.toSavedText({ targetInCents: 500000, savedInCents: 195000 })).toBe(
      "R$ 1.950,00 de R$ 5.000,00",
    );
  });

  it("mostra a porcentagem arredondada", () => {
    expect(goalMapper.toPercentText({ ratio: 0.333334 })).toBe("33%");
    expect(goalMapper.toPercentText({ ratio: 1 })).toBe("100%");
    expect(goalMapper.toPercentText({ ratio: 0 })).toBe("0%");
  });
});

describe("goalMapper: prazo (BR-M05)", () => {
  it.each([
    [-3, "prazo vencido"],
    [0, "vence hoje"],
    [1, "faltam 1 dia"],
    [59, "faltam 59 dias"],
    [60, "faltam 2 meses"],
    [304, "faltam 10 meses"],
  ])("com prazo em %s dias diz %s", (daysLeft, text) => {
    expect(goalMapper.toTimeLeftText({ daysLeft })).toBe(text);
  });

  it.each([
    [5, "2026-11-18", "até qua, 18 nov · faltam 5 dias"],
    [1, "2026-11-14", "até amanhã · faltam 1 dia"],
    [0, today, "vence hoje"],
  ])("a %s dias, junta o dia do prazo e o que falta", (daysLeft, dueDate, text) => {
    expect(goalMapper.toDueText({ dueDate, daysLeft }, today)).toBe(text);
  });
});
