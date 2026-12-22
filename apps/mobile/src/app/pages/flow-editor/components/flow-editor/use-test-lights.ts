import { useCallback, useEffect, useState } from "react";

const STEP_MILLISECONDS = 650;

/** Quem pediu menos movimento no aparelho vê o caminho aceso de uma vez. */
const prefersStillness = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

type Test = { steps: readonly string[][]; litCount: number; onEnd: () => void };

/** Acende os blocos do teste um passo por vez, de cima para baixo. */
export function useTestLights() {
  const [test, setTest] = useState<Test | null>(null);

  useEffect(() => {
    if (test === null || test.litCount >= test.steps.length) return;
    const timer = setTimeout(() => {
      const litCount = test.litCount + 1;
      setTest({ ...test, litCount });
      if (litCount === test.steps.length) test.onEnd();
    }, STEP_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [test]);

  return {
    /** `null` quando não há teste na tela. */
    litIds: test === null ? null : new Set(test.steps.slice(0, test.litCount).flat()),
    isRunning: test !== null && test.litCount < test.steps.length,
    start: useCallback((steps: readonly string[][], onEnd: () => void) => {
      const isStill = prefersStillness();
      setTest({ steps, litCount: isStill ? steps.length : 1, onEnd });
      if (isStill) onEnd();
    }, []),
    clear: useCallback(() => setTest(null), []),
  };
}
