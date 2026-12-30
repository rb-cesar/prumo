/*
 * O texto dela chegando à tela: algumas letras por vez, cada leva surgindo do transparente. Aqui é só
 * a conta; quem marca o tempo é o `use-typed-text.ts`.
 */

/** Quanto dura o surgir de cada letra. */
export const FADE_IN_MS = 320;
/** Em quantos passos o que falta é escrito: rápido no começo, suave no fim. */
const STEPS_LEFT = 40;

type Wave = { start: number; end: number; bornAt: number };

export type TypedText = { length: number; waves: Wave[]; now: number };

export type FadingPart = { key: number; text: string; opacity: number };

export const startTyping = (length: number): TypedText => ({ length, waves: [], now: 0 });

export function isTyping(typed: TypedText, text: string): boolean {
  return typed.length < text.length || typed.waves.length > 0;
}

/** Um passo: mais letras, e as que terminaram de surgir viram texto comum. */
export function advance(typed: TypedText, text: string, now: number): TypedText {
  const waves = typed.waves.filter((wave) => now - wave.bornAt < FADE_IN_MS);
  if (typed.length >= text.length) return { length: typed.length, waves, now };
  const step = Math.max(1, Math.ceil((text.length - typed.length) / STEPS_LEFT));
  const length = Math.min(text.length, typed.length + step);
  return { length, waves: [...waves, { start: typed.length, end: length, bornAt: now }], now };
}

/** O que já está firme e o que ainda está surgindo. */
export function partsOf(typed: TypedText, text: string): { solid: string; fading: FadingPart[] } {
  return {
    solid: text.slice(0, typed.waves[0]?.start ?? typed.length),
    fading: typed.waves.map((wave) => ({
      key: wave.start,
      text: text.slice(wave.start, wave.end),
      opacity: Math.min(1, (typed.now - wave.bornAt) / FADE_IN_MS),
    })),
  };
}
