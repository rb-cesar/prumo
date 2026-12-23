import type { ChatMode } from "@prumo/shared/schemas/chat.schema";
import { useEffect, useState } from "react";
import { MODE_STEPS } from "@/app/pages/chat/chat-mode";

const STEP_IN_MS = 500;

/** As etapas enquanto a resposta não vem; depois, recolhidas. */
export function Thinking({ mode, isDone }: { mode: ChatMode; isDone: boolean }) {
  const steps = MODE_STEPS[mode];
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (isDone) return;
    const timer = setInterval(
      () => setCurrent((step) => Math.min(step + 1, steps.length - 1)),
      STEP_IN_MS,
    );
    return () => clearInterval(timer);
  }, [isDone, steps.length]);

  const list = (
    <ol className="chat-steps">
      {steps.map((step, index) => {
        const state = isDone || index < current ? "done" : index === current ? "now" : "next";
        return (
          <li key={step} data-state={state}>
            {step}
          </li>
        );
      })}
    </ol>
  );

  if (isDone) {
    return (
      <details className="chat-thought">
        <summary>Ver as {steps.length} etapas</summary>
        {list}
      </details>
    );
  }
  return (
    <div className="chat-thought" role="status" aria-label="Lendo a frase">
      <strong>Pensando…</strong>
      {list}
    </div>
  );
}
