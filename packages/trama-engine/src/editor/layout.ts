/* Onde um card novo cai: em escada, um pouco à direita e abaixo do anterior. */

import type { FlowPort } from "../model/flow.ts";

export type Spot = { x: number; y: number };

const STEP = { x: 116, y: 138 };
/** O "Sim" da Condição abre para o lado, na altura do card. */
const BESIDE = { x: 140, y: -20 };
const ROOM = 100;

export function placeAfter(taken: readonly Spot[], from: Spot | null, port: FlowPort): Spot {
  const isTaken = ({ x, y }: Spot) =>
    taken.some((other) => Math.abs(other.x - x) < ROOM && Math.abs(other.y - y) < ROOM);
  const start = from ?? taken.at(-1) ?? null;
  if (start === null) return { x: 0, y: 0 };
  const step = port === "yes" ? BESIDE : STEP;
  let spot = { x: start.x + step.x, y: start.y + step.y };
  while (isTaken(spot)) spot = { x: spot.x, y: spot.y + STEP.y };
  return spot;
}
