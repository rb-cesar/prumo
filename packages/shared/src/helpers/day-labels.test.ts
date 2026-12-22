import { describe, expect, it } from "vitest";
import {
  describeDay,
  describeFullDate,
  describeMonth,
  describeShortDate,
  describeWeekday,
  monthName,
} from "./day-labels.ts";

const today = "2026-11-13";

describe("describeDay", () => {
  it("usa Hoje, Ontem e Amanhã para os dias vizinhos", () => {
    expect([
      describeDay("2026-11-13", today),
      describeDay("2026-11-12", today),
      describeDay("2026-11-14", today),
    ]).toEqual(["Hoje", "Ontem", "Amanhã"]);
  });

  it("escreve os outros dias com o dia da semana", () => {
    expect(describeDay("2026-11-18", today)).toBe("qua, 18 nov");
  });
});

describe("meses", () => {
  it("dá o nome do mês sozinho", () => {
    expect(monthName("2026-11-13")).toBe("novembro");
  });

  it("descreve o mês e o ano, com a inicial maiúscula", () => {
    expect(describeMonth("2026-03-01")).toBe("Março de 2026");
  });
});

describe("describeFullDate", () => {
  it.each([
    ["2026-12-02", "quarta-feira, 2 de dezembro de 2026"],
    ["2026-11-29", "domingo, 29 de novembro de 2026"],
    ["2027-01-01", "sexta-feira, 1 de janeiro de 2027"],
    ["2028-02-29", "terça-feira, 29 de fevereiro de 2028"],
  ])("escreve %s por extenso", (isoDate, expected) => {
    expect(describeFullDate(isoDate)).toBe(expected);
  });
});

describe("describeShortDate", () => {
  it("diz o dia e o mês, e o ano só quando está longe", () => {
    expect(describeShortDate("2027-01-30", "2026-12-22")).toBe("30 jan");
    expect(describeShortDate("2028-01-30", "2026-12-22")).toBe("30 jan 2028");
  });
});

describe("describeWeekday", () => {
  it("diz o dia da semana sem 'feira'", () => {
    expect(describeWeekday("2026-12-22")).toBe("terça, 22 de dezembro");
    expect(describeWeekday("2026-12-26")).toBe("sábado, 26 de dezembro");
  });
});
