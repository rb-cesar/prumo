/**
 * Divide o histórico do chat entre o que pode ser lido ("open") e o que fica só para a prova ("test"),
 * antes de alguém olhar as frases (ver ../pedidos.md). Puro: mesma entrada, mesma divisão.
 */
import { createHash } from "node:crypto";
import { similarity } from "../prova/semelhanca.mjs";

/** Acima disto, duas frases são quase a mesma: ficam do mesmo lado. */
const NEAR_COPY_THRESHOLD = 0.8;
const RESERVED_ONE_IN = 3;

function drawnSide(phrase) {
  const digest = createHash("sha256").update(phrase.trim().toLowerCase()).digest();
  return digest.readUInt32BE(0) % RESERVED_ONE_IN === 0 ? "test" : "open";
}

/** Quase igual a uma já lida não serve mais de prova: "open" vale mais que "test". */
function sideFor(phrase, decided) {
  const sidesOfNearCopies = decided
    .filter((other) => similarity(other.phrase, phrase) > NEAR_COPY_THRESHOLD)
    .map((other) => other.side);
  if (sidesOfNearCopies.length === 0) return drawnSide(phrase);
  return sidesOfNearCopies.includes("open") ? "open" : "test";
}

/** `previousSides` é `{ id: lado }`; quem já está nele não muda. Devolve a divisão completa. */
export function assignSides(requests, previousSides) {
  const sides = { ...previousSides };
  const decided = requests
    .filter((request) => sides[request.id] !== undefined)
    .map((request) => ({ phrase: request.phrase, side: sides[request.id] }));
  for (const request of requests) {
    if (sides[request.id] !== undefined) continue;
    sides[request.id] = sideFor(request.phrase, decided);
    decided.push({ phrase: request.phrase, side: sides[request.id] });
  }
  return sides;
}
