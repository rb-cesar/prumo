import { useEffect, useState } from "react";

const TICK_IN_MS = 24;
/** Em quantos passos o que falta é escrito: rápido no começo, suave no fim. */
const STEPS_LEFT = 40;

/** O texto aparecendo aos poucos. Sem `animate`, ele aparece inteiro. */
export function useTypedText(text: string, animate: boolean): string {
  const [length, setLength] = useState(animate ? 0 : text.length);

  useEffect(() => {
    if (!animate || length >= text.length) return;
    const timer = setTimeout(
      () => setLength(length + Math.max(1, Math.ceil((text.length - length) / STEPS_LEFT))),
      TICK_IN_MS,
    );
    return () => clearTimeout(timer);
  }, [animate, length, text]);

  return animate ? text.slice(0, length) : text;
}
