// node --test doc/experiments/ia-local/gastos/treino/calendario.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDays,
  daysUntilDate,
  daysUntilDayOfMonth,
  daysUntilWeekday,
  describeToday,
  userMessage,
  weekdayOf,
} from "./calendario.mjs";

describe("calendário dos dados", () => {
  it("diz o dia por extenso, como o app", () => {
    assert.equal(describeToday("2026-12-02"), "quarta-feira, 2 de dezembro de 2026");
    assert.equal(describeToday("2028-02-29"), "terça-feira, 29 de fevereiro de 2028");
    assert.equal(describeToday("2026-11-29"), "domingo, 29 de novembro de 2026");
    assert.equal(describeToday("2026-12-05"), "sábado, 5 de dezembro de 2026");
  });

  it("a mensagem da pessoa tem a data na primeira linha e a frase na segunda", () => {
    assert.equal(
      userMessage("2026-12-02", "ligar pro banco"),
      "Hoje é quarta-feira, 2 de dezembro de 2026.\nligar pro banco",
    );
  });

  it("soma dias atravessando mês, ano e fevereiro bissexto", () => {
    assert.equal(addDays("2026-12-30", 3), "2027-01-02");
    assert.equal(addDays("2028-02-28", 1), "2028-02-29");
    assert.equal(addDays("2027-02-28", 1), "2027-03-01");
    assert.equal(addDays("2026-12-02", -2), "2026-11-30");
  });

  it("conta os dias até um dia da semana, de 1 a 7", () => {
    assert.equal(daysUntilWeekday("2026-12-02", 5), 2);
    assert.equal(daysUntilWeekday("2026-12-02", 4), 1);
    assert.equal(daysUntilWeekday("2026-12-02", 3), 7);
    assert.equal(daysUntilWeekday("2026-12-02", 0), 4);
  });

  it("conta os dias até um dia do mês, no mês seguinte quando já passou", () => {
    assert.equal(daysUntilDayOfMonth("2026-12-02", 20), 18);
    assert.equal(daysUntilDayOfMonth("2026-12-30", 3), 4);
    assert.equal(daysUntilDayOfMonth("2026-01-31", 1), 1);
    assert.equal(daysUntilDayOfMonth("2026-12-28", 27), 30);
  });

  it("conta os dias até uma data, no ano seguinte quando já passou", () => {
    assert.equal(daysUntilDate("2026-12-02", 25, 12), 23);
    assert.equal(daysUntilDate("2026-12-26", 25, 12), 364);
    assert.equal(daysUntilDate("2026-12-02", 2, 12), 365);
    assert.equal(
      weekdayOf(addDays("2026-12-02", daysUntilDate("2026-12-02", 1, 1))),
      weekdayOf("2027-01-01"),
    );
  });
});
