/*
 * A conta da onda do toque. Ela anda sempre no mesmo ritmo e se desmancha com a distância, seja qual for
 * o tamanho de quem foi tocado. Não volta das bordas: o rebote chamava atenção demais para o botão.
 */

/** Até onde a onda chega antes de sumir. */
export const REACH = 96;
/** O tamanho com que ela nasce, para o toque responder no primeiro quadro. */
const BORN_WITH = 14;
export type Drop = { x: number; y: number };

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
