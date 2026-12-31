/* Onde a folha para quando o dedo a solta. */

export type SheetPosition = "full" | "rest" | "closed";

/** Quantos segundos da velocidade do dedo contam como caminho: um puxão rápido vale por um longo. */
const CARRY_IN_SECONDS = 0.15;
/** Quanto é preciso arrastar para a folha trocar de tamanho. */
const PULL = 60;
/** Quanto da altura de repouso precisa descer para fechar. Grande, para não fechar sem querer. */
const CLOSE_PART = 0.35;

type Release = {
  from: "full" | "rest";
  /** Quanto o dedo andou; para baixo é positivo. */
  moved: number;
  velocity: number;
  rest: number;
  full: number;
};

export function positionAfterDrag({ from, moved, velocity, rest, full }: Release): SheetPosition {
  "worklet";
  const way = moved + velocity * CARRY_IN_SECONDS;
  const gap = full - rest;
  // Da tela inteira, fechar pede passar do tamanho de repouso e seguir descendo.
  if (way > (from === "full" ? gap : 0) + rest * CLOSE_PART) return "closed";
  if (from === "rest") return way < -PULL ? "full" : "rest";
  return way > Math.min(PULL, gap / 2) ? "rest" : "full";
}
