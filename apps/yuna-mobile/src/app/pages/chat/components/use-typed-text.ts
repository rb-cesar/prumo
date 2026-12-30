import { useEffect, useState } from "react";
import { advance, isTyping, partsOf, startTyping } from "./typed-text";

const TICK_IN_MS = 24;

/** O texto aparecendo aos poucos. Sem `animate`, ele aparece inteiro. */
export function useTypedText(text: string, animate: boolean) {
  const [typed, setTyped] = useState(() => startTyping(animate ? 0 : text.length));
  const isRunning = animate && isTyping(typed, text);

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(
      () => setTyped((past) => advance(past, text, Date.now())),
      TICK_IN_MS,
    );
    return () => clearInterval(timer);
  }, [isRunning, text]);

  return animate ? partsOf(typed, text) : { solid: text, fading: [] };
}
