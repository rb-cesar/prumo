/*
 * Todo o tempo e a curva do que se mexe no app. Ajustar o ritmo é mexer só aqui.
 */

/** A troca de tela, e o marcador do menu, que anda junto. */
export const TRANSITION_IN_MS = 340;
/** A curva de Bézier da troca: os dois primeiros números são a arrancada, os dois últimos o freio. */
export const TRANSITION_CURVE = [0.42, 0, 0.18, 1] as const;
/** A folha de baixo ao abrir, mudar de tamanho ou fechar. */
export const SHEET_IN_MS = 300;
/** Um elemento que surge ou toma o lugar de outro. */
export const APPEAR_IN_MS = 200;
/** Cada letra da resposta. */
export const LETTER_FADE_IN_MS = 320;
/** A onda do toque, do começo até sumir. */
export const TOUCH_WAVE_IN_MS = 640;
/** Cada pulo dos três pontinhos. */
export const DOT_HOP_IN_MS = 460;
