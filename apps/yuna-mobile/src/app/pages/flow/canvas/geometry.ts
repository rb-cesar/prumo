/*
 * As contas do diagrama: onde ficam as saídas, a curva de um fio e em que o dedo encostou. Funções
 * puras, marcadas para rodar também na thread da tela, sem esperar o JavaScript.
 */

export const NODE_SIZE = 88;
/** O nome embaixo do card também se toca. */
const NODE_REACH = 130;
export const STUB_LENGTH = 60;
export const MIN_SCALE = 0.35;
export const MAX_SCALE = 1.8;

export type Point = { x: number; y: number };
export type View = Point & { k: number };
export type Port = "out" | "yes" | "no";
export type Shape = { id: string; ports: readonly Port[] };
export type Link = { from: string; port: Port; to: string };
export type Positions = Record<string, Point>;

export type Hit =
  | { kind: "port"; id: string; port: Port }
  | { kind: "node"; id: string }
  | { kind: "wire"; index: number }
  | { kind: "background" };

/** A altura da saída dentro do card: a Condição tem duas, o "sim" em cima. */
export function portHeight(port: Port): number {
  "worklet";
  if (port === "yes") return 24;
  return port === "no" ? 64 : NODE_SIZE / 2;
}

export function outOf(position: Point, port: Port): Point {
  "worklet";
  return { x: position.x + NODE_SIZE, y: position.y + portHeight(port) };
}

export function intoOf(position: Point): Point {
  "worklet";
  return { x: position.x, y: position.y + NODE_SIZE / 2 };
}

/** Os pontos de controle: o fio sai para a direita e chega pela esquerda, como no n8n. */
function bend(from: Point, to: Point, minimum: number): number {
  "worklet";
  return Math.max(minimum, Math.abs(to.x - from.x) / 2);
}

export function curve(from: Point, to: Point, scale = 1): string {
  "worklet";
  const dx = bend(from, to, 36 * scale);
  return `M${from.x} ${from.y} C${from.x + dx} ${from.y} ${to.x - dx} ${to.y} ${to.x} ${to.y}`;
}

export function onScreen(point: Point, view: View): Point {
  "worklet";
  return { x: point.x * view.k + view.x, y: point.y * view.k + view.y };
}

export function inWorld(point: Point, view: View): Point {
  "worklet";
  return { x: (point.x - view.x) / view.k, y: (point.y - view.y) / view.k };
}

/** Aproxima ou afasta mantendo parado o que está em `center`. */
export function zoomAround(view: View, scale: number, center: Point): View {
  "worklet";
  const k = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
  return {
    k,
    x: center.x - ((center.x - view.x) * k) / view.k,
    y: center.y - ((center.y - view.y) * k) / view.k,
  };
}

/** Todos os cards dentro da tela, sem passar do tamanho natural. */
export function fitView(positions: Point[], width: number, height: number): View {
  if (positions.length === 0 || width === 0) return { x: 0, y: 0, k: 1 };
  const left = Math.min(...positions.map(({ x }) => x)) - 34;
  const right = Math.max(...positions.map(({ x }) => x)) + 156;
  const top = Math.min(...positions.map(({ y }) => y)) - 40;
  const bottom = Math.max(...positions.map(({ y }) => y)) + 140;
  const wanted = Math.min(1, width / (right - left), (height - 80) / (bottom - top));
  const k = Math.max(MIN_SCALE, wanted);
  return {
    k,
    x: (width - (right - left) * k) / 2 - left * k,
    y: (height - (bottom - top) * k) / 2 - top * k,
  };
}

function isNear(point: Point, target: Point, radius: number): boolean {
  "worklet";
  return Math.hypot(point.x - target.x, point.y - target.y) <= radius;
}

function distanceToCurve(point: Point, from: Point, to: Point): number {
  "worklet";
  const dx = bend(from, to, 36);
  let closest = Number.POSITIVE_INFINITY;
  for (let step = 0; step <= 24; step++) {
    const t = step / 24;
    const rest = 1 - t;
    const a = rest * rest * rest;
    const b = 3 * rest * rest * t;
    const c = 3 * rest * t * t;
    const d = t * t * t;
    const x = a * from.x + b * (from.x + dx) + c * (to.x - dx) + d * to.x;
    const y = a * from.y + b * (from.y + 0) + c * to.y + d * to.y;
    closest = Math.min(closest, Math.hypot(point.x - x, point.y - y));
  }
  return closest;
}

function portAt(point: Point, shape: Shape, position: Point, links: readonly Link[]) {
  "worklet";
  for (const port of shape.ports) {
    const out = outOf(position, port);
    if (isNear(point, out, 18)) return port;
    // O "+" ao lado só existe na saída sem fio.
    const isFree = !links.some((link) => link.from === shape.id && link.port === port);
    const stub = { x: out.x + STUB_LENGTH - 16, y: out.y };
    if (isFree && isNear(point, stub, 24)) return port;
  }
  return null;
}

/** `point` já nas coordenadas do diagrama. O que está por cima ganha. */
export function hitTest(
  point: Point,
  shapes: readonly Shape[],
  links: readonly Link[],
  positions: Positions,
): Hit {
  "worklet";
  for (let index = shapes.length - 1; index >= 0; index--) {
    const shape = shapes[index] as Shape;
    const position = positions[shape.id];
    if (!position) continue;
    const port = portAt(point, shape, position, links);
    if (port !== null) return { kind: "port", id: shape.id, port };
    const isInside =
      point.x >= position.x - 10 &&
      point.x <= position.x + NODE_SIZE &&
      point.y >= position.y &&
      point.y <= position.y + NODE_REACH;
    if (isInside) return { kind: "node", id: shape.id };
  }
  for (let index = 0; index < links.length; index++) {
    const link = links[index] as Link;
    const from = positions[link.from];
    const to = positions[link.to];
    if (!from || !to) continue;
    if (distanceToCurve(point, outOf(from, link.port), intoOf(to)) <= 16) {
      return { kind: "wire", index };
    }
  }
  return { kind: "background" };
}

/** Onde pôr o card que vem depois de outro: um degrau abaixo e à direita, sem cair em cima. */
export function placeAfter(taken: readonly Point[], from: Point | null, port: Port): Point {
  if (from === null) {
    let y = 0;
    while (taken.some((other) => Math.abs(other.x) < 100 && Math.abs(other.y - y) < 130)) y += 150;
    return { x: 0, y };
  }
  const isUp = port === "yes";
  let x = from.x + (isUp ? 140 : 116);
  const y = from.y + (isUp ? -20 : 138);
  while (taken.some((other) => Math.abs(other.x - x) < 100 && Math.abs(other.y - y) < 130)) {
    x += 130;
  }
  return { x, y };
}
