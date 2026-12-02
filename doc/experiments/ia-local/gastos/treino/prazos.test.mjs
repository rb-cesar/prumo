// node --test doc/experiments/ia-local/gastos/treino/prazos.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDays, dayOfMonthOf, weekdayOf } from "./calendario.mjs";
import { createRandom } from "./gerar.mjs";
import { randomDeadline, randomOverdue } from "./prazos.mjs";

const WEEKDAY_STEMS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const random = createRandom(11);
const draws = Array.from({ length: 4000 }, () => {
  const today = addDays("2026-01-01", random.between(0, 1095));
  return { today, ...randomDeadline(random, today) };
});

describe("prazos", () => {
  it("o dia da semana dito é o dia da semana da data", () => {
    const named = draws.filter(({ text }) => WEEKDAY_STEMS.some((stem) => text.includes(stem)));
    assert.ok(named.length > 100);
    for (const { today, text, days } of named) {
      const stem = WEEKDAY_STEMS[weekdayOf(addDays(today, days))];
      assert.ok(text.includes(stem), `${today} | ${text} | ${days}`);
      assert.ok(days >= 1 && days <= 6, `${today} | ${text} | ${days}`);
    }
  });

  it("o dia do mês dito é o dia da data", () => {
    const dated = draws.filter(({ text }) => /\bdia \d+\b(?!\/)/.test(text));
    assert.ok(dated.length > 100);
    for (const { today, text, days } of dated) {
      const said = Number(text.match(/\bdia (\d+)\b/)[1]);
      assert.equal(dayOfMonthOf(addDays(today, days)), said, `${today} | ${text} | ${days}`);
      assert.ok(days >= 1 && days <= 31, `${today} | ${text} | ${days}`);
    }
  });

  it("dia e mês ditos são os da data, sempre à frente", () => {
    const dated = draws.filter(({ text }) => /\d+\/\d+/.test(text));
    assert.ok(dated.length > 50);
    for (const { today, text, days } of dated) {
      const [, day, month] = text.match(/(\d+)\/(\d+)/).map(Number);
      const target = addDays(today, days);
      assert.deepEqual([dayOfMonthOf(target), Number(target.slice(5, 7))], [day, month], text);
      assert.ok(days >= 1 && days <= 366, `${today} | ${text} | ${days}`);
    }
  });

  it("amanhã, hoje, depois de amanhã e daqui a N dias dizem os dias certos", () => {
    for (const { text, days, time } of draws) {
      if (/depois de amanhã/.test(text)) assert.equal(days, 2, text);
      else if (/amanhã/.test(text)) assert.equal(days, 1, text);
      else if (/\bhoje\b/.test(text)) assert.equal(days, 0, text);
      const count = text.match(/(?:daqui a|em) (\d+) dias/)?.[1];
      if (count !== undefined) assert.equal(days, Number(count), text);
      if (days === null) assert.equal(time, null, text);
    }
  });

  it("a hora dita em números é a hora do prazo, e a hora sem dia vale hoje", () => {
    const readTime = (text) => {
      const period = text.match(/(\d{1,2})(?:h(\d{2})| e meia)? da (manhã|tarde|noite)/);
      if (period !== null) {
        const hour = Number(period[1]) + (period[3] === "manhã" ? 0 : 12);
        const minute = period[2] ?? (period[0].includes("e meia") ? "30" : "00");
        return `${String(hour).padStart(2, "0")}:${minute}`;
      }
      const plain = text.match(/(\d{1,2})(?:h(\d{2})?|:(\d{2})| horas)(?!\d)/);
      if (plain === null) return null;
      return `${plain[1].padStart(2, "0")}:${plain[2] ?? plain[3] ?? "00"}`;
    };
    const timed = draws.filter(({ text }) => readTime(text) !== null);
    assert.ok(timed.length > 100);
    for (const { text, time, days } of timed) {
      assert.equal(time, readTime(text), text);
      assert.notEqual(days, null, text);
    }
  });

  it("o que já passou tem dias negativos", () => {
    const overdue = Array.from({ length: 200 }, () => randomOverdue(random));
    assert.ok(overdue.every(({ days }) => days < 0));
    assert.ok(overdue.some(({ text }) => text === "ontem"));
  });

  it("há prazo de todo tipo: com hora, só hora, vago", () => {
    assert.ok(draws.some(({ days, time }) => days === 0 && time !== null));
    assert.ok(draws.some(({ days, time }) => days > 0 && time !== null));
    assert.ok(draws.some(({ days, time }) => days === null && time === null));
    assert.ok(draws.some(({ text }) => text === "meia-noite"));
  });
});
