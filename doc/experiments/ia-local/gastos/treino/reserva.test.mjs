import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { assignSides } from "./reserva.mjs";

const request = (id, phrase) => ({ id, phrase });

/** Frases bem diferentes entre si, para o sorteio decidir cada uma. */
const DIFFERENT_PHRASES = [
  "paguei o aluguel",
  "levei o carro na oficina",
  "comprei um caderno",
  "marcar o dentista na terça",
  "recebi o salário",
  "quanto sobrou no mercado?",
  "guardei dinheiro para a viagem",
  "apaga o último lançamento",
  "fui ao cinema com a turma",
  "o boleto vence na sexta",
  "vendi o sofá antigo",
  "tomei um café na padaria",
];
/** Texto de letras sem sentido, sempre o mesmo para a mesma posição: um não se parece com o outro. */
const gibberish = (position) =>
  createHash("sha256")
    .update(String(position))
    .digest("hex")
    .replace(/\d/g, (digit) => "ghijklmnop"[digit]);
const manyRequests = Array.from({ length: 60 }, (_, position) =>
  request(`r${position}`, gibberish(position)),
);

test("reserva uma parte das frases novas para a prova e deixa a maioria aberta", () => {
  const sides = Object.values(assignSides(manyRequests, {}));

  const reserved = sides.filter((side) => side === "test").length;
  assert.equal(sides.length, 60);
  assert.ok(reserved >= 10 && reserved <= 30, `reservadas: ${reserved}`);
});

test("quem já tem um lado continua nele quando chegam frases novas", () => {
  const first = assignSides(manyRequests.slice(0, 20), {});

  const later = assignSides(manyRequests, first);

  for (const [id, side] of Object.entries(first)) assert.equal(later[id], side);
});

test("a frase quase igual a uma já vista não vai para a prova, mesmo mudando o número", () => {
  const previous = { seen: "open" };
  const requests = [
    request("seen", "Vendi uma bancada gamer no valor de R$ 950"),
    ...Array.from({ length: 9 }, (_, n) =>
      request(`copy${n}`, `Vendi uma bancada gamer no valor de R$ ${100 + n}`),
    ),
  ];

  const sides = assignSides(requests, previous);

  assert.deepEqual(new Set(Object.values(sides)), new Set(["open"]));
});

test("frases repetidas ficam todas do mesmo lado", () => {
  for (const phrase of DIFFERENT_PHRASES) {
    const sides = assignSides([request("a", phrase), request("b", phrase.toUpperCase())], {});

    assert.equal(sides.a, sides.b, phrase);
  }
});
