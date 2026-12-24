import type { ChatMode } from "@prumo/shared/schemas/chat.schema";
import { MODE_STEPS } from "@/app/pages/chat/chat-mode";
import type { OutgoingPhrase } from "@/stores/chat.store";

type ThinkingProps = { mode: ChatMode; step: OutgoingPhrase["step"]; isDone: boolean };

/** As etapas enquanto a resposta não vem; depois, recolhidas. */
export function Thinking({ mode, step: running, isDone }: ThinkingProps) {
  const steps = MODE_STEPS[mode];
  const current = running === "understanding" ? 0 : 1;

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
