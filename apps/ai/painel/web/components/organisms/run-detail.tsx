import { useEffect, useRef, useState } from "react";
import type { RunDto } from "../../../shared/run.ts";
import { durationText, KIND_LABELS, STATUS_DISPLAYS, scoreText } from "../../run-texts.ts";
import { Button } from "../atoms/button.tsx";
import { Chip } from "../atoms/chip.tsx";
import { Section } from "../molecules/section.tsx";

type RunDetailProps = { run: RunDto; log: string; onStop: (id: string) => void };

export function RunDetail({ run, log, onStop }: RunDetailProps) {
  const status = STATUS_DISPLAYS[run.status];
  const running = run.status === "rodando";
  const { progress } = run;
  return (
    <Section>
      <Section.Title title={running ? "Em andamento" : "Run escolhido"} />
      <Section.Card>
        <div className="row between">
          <strong>
            {KIND_LABELS[run.kind]} · {durationText(run, new Date())}
          </strong>
          <Chip label={status.label} tone={status.tone} />
        </div>
        <p className="small muted">
          Etapa {run.currentStep + 1} de {run.steps.length}: {run.steps[run.currentStep]}
          {progress ? ` · ${progress.done} de ${progress.total}` : ""}
        </p>
        {progress && running ? (
          <div className="track">
            <span style={{ width: `${(100 * progress.done) / progress.total}%` }} />
          </div>
        ) : null}
        {run.score ? (
          <p>
            Nota na prova: <strong>{scoreText(run.score)}</strong>
          </p>
        ) : null}
        {run.mineScore ? (
          <p>
            Nas suas frases: <strong>{scoreText(run.mineScore)}</strong>
            {run.currentMineScore ? ` · o modelo atual fez ${scoreText(run.currentMineScore)}` : ""}
          </p>
        ) : null}
        <LogView text={log} />
        {running ? <StopButton key={run.id} onStop={() => onStop(run.id)} /> : null}
      </Section.Card>
    </Section>
  );
}

/** A saída dos scripts, sempre mostrando o fim, a não ser que a pessoa tenha rolado para cima. */
function LogView({ text }: { text: string }) {
  const element = useRef<HTMLPreElement>(null);
  const followsEnd = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: rola de novo quando o texto muda
  useEffect(() => {
    if (followsEnd.current && element.current) {
      element.current.scrollTop = element.current.scrollHeight;
    }
  }, [text]);
  return (
    <pre
      ref={element}
      className="log"
      onScroll={({ currentTarget: log }) => {
        followsEnd.current = log.scrollHeight - log.scrollTop - log.clientHeight < 24;
      }}
    >
      {text || "Sem saída ainda."}
    </pre>
  );
}

/** Parar perde a volta em andamento: por isso são dois toques. */
function StopButton({ onStop }: { onStop: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="actions">
      <Button variant="danger" onClick={() => (confirming ? onStop() : setConfirming(true))}>
        {confirming ? "Confirmar: parar e perder a volta atual" : "Parar"}
      </Button>
    </div>
  );
}
