import { useEffect, useRef, useState } from "react";
import type { RunDto } from "../../../shared/run.ts";
import { durationText, runLabel, STATUS_DISPLAYS, scoreText } from "../../run-texts.ts";
import { Button } from "../atoms/button.tsx";
import { Chip } from "../atoms/chip.tsx";

type RunDetailProps = {
  run: RunDto;
  log: string;
  /** Outro run está ocupando a placa. */
  busy: boolean;
  onStop: (id: string) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
};

export function RunDetail({ run, log, busy, onStop, onPause, onResume }: RunDetailProps) {
  const status = STATUS_DISPLAYS[run.status];
  const running = run.status === "rodando";
  const { progress } = run;
  return (
    <div className="stack run-detail">
      <div className="row between">
        <strong>
          {runLabel(run)} · {durationText(run, new Date())}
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
      {run.crudScore ? (
        <p>
          Nas operações novas: <strong>{scoreText(run.crudScore)}</strong>
        </p>
      ) : null}
      {run.mineScore ? (
        <p>
          Nas suas frases: <strong>{scoreText(run.mineScore)}</strong>
          {run.currentMineScore ? ` · o modelo atual fez ${scoreText(run.currentMineScore)}` : ""}
        </p>
      ) : null}
      <LogView text={log} />
      {running ? (
        <div className="actions">
          {run.canPause ? (
            <Button variant="secondary" onClick={() => onPause(run.id)}>
              Pausar
            </Button>
          ) : null}
          <StopButton key={run.id} onStop={() => onStop(run.id)} />
        </div>
      ) : null}
      {run.canResume ? (
        <div className="actions">
          <Button variant="primary" disabled={busy} onClick={() => onResume(run.id)}>
            Continuar de onde parou
          </Button>
        </div>
      ) : null}
    </div>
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

/** Parar perde o que veio depois do último salvamento: por isso são dois toques. */
function StopButton({ onStop }: { onStop: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <Button variant="danger" onClick={() => (confirming ? onStop() : setConfirming(true))}>
      {confirming ? "Confirmar: parar já" : "Parar"}
    </Button>
  );
}
