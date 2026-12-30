/*
 * A conta da onda do toque. Ela anda sempre no mesmo ritmo e se desmancha com a distância, seja qual for
 * o tamanho de quem foi tocado. Só volta da borda onde o componente é pequeno demais para ela sumir antes.
 */

/** Até onde a onda chega antes de sumir. */
export const REACH = 96;
/** Em quanto tempo ela chega lá. */
export const WAVE_IN_MS = 640;
/** O tamanho com que ela nasce, para o toque responder no primeiro quadro. */
const BORN_WITH = 14;
/** Componente maior que isto engole a onda: nada volta. */
const SMALL = REACH * 2;
/** A volta é mais fraca que a ida. */
const ECHO_STRENGTH = 0.45;

export type Drop = { x: number; y: number; width: number; height: number };

export type Source = { key: string; x: number; y: number; strength: number };

/** O raio num instante de 0 a 1: sai rápido e vai perdendo força, sem parada brusca. */
export function radiusAt(time: number): number {
  "worklet";
  const eased = 1 - (1 - time) ** 1.7;
  return BORN_WITH + (REACH - BORN_WITH) * eased;
}

/** A força num instante de 0 a 1: firma num piscar e some aos poucos. */
export function strengthAt(time: number): number {
  "worklet";
  if (time <= 0 || time >= 1) return 0;
  return Math.min(1, time / 0.08) * (1 - time) ** 1.5;
}

/**
 * De onde saem as ondas: do toque e, num componente pequeno, do reflexo dele em cada borda que a onda
 * alcança (um círculo do outro lado da borda é a onda voltando).
 */
export function sourcesOf({ x, y, width, height }: Drop): Source[] {
  const touch = { key: "touch", x, y, strength: 1 };
  if (Math.max(width, height) > SMALL) return [touch];
  const edges = [
    { key: "left", x: -x, y, away: x },
    { key: "right", x: 2 * width - x, y, away: width - x },
    { key: "top", x, y: -y, away: y },
    { key: "bottom", x, y: 2 * height - y, away: height - y },
  ];
  const echoes = edges
    .filter((edge) => edge.away < REACH)
    .map(({ key, x, y }) => ({ key, x, y, strength: ECHO_STRENGTH }));
  return [touch, ...echoes];
}
