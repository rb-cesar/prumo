// Etapas 4 a 8: rodar, medir e publicar.
import type { RunDto, Score } from "../../shared/run.ts";
import { Button } from "../components/atoms/button.tsx";
import { RunDetail } from "../components/organisms/run-detail.tsx";
import { RunHistory } from "../components/organisms/run-history.tsx";
import type { usePanel } from "../hooks/use-panel.ts";
import { scoreText, startedText } from "../run-texts.ts";

type Panel = ReturnType<typeof usePanel>;

const isBlocked = ({ panel, runningRun }: Panel) =>
  !panel || runningRun !== null || panel.problems.length > 0;

function Problems({ panel }: { panel: Panel }) {
  return panel.panel?.problems.map((problem) => (
    <p key={problem} className="chip" data-tone="near">
      {problem}
    </p>
  ));
}

/** Vale para o ensaio e para o treino: o ensaio mede a placa com as mesmas frases do treino. */
function Scope({ panel }: { panel: Panel }) {
  return (
    <label className="row">
      <input
        type="checkbox"
        checked={panel.crud}
        onChange={(event) => panel.setCrud(event.target.checked)}
      />
      <span>Ensinar também a pesquisar, mudar e apagar (CRUD)</span>
    </label>
  );
}

function Current({ panel }: { panel: Panel }) {
  const run = panel.shownRun;
  return run ? (
    <RunDetail
      run={run}
      log={panel.log}
      busy={isBlocked(panel)}
      onStop={panel.stop}
      onPause={panel.pause}
      onResume={panel.resume}
    />
  ) : null;
}

export function RehearsalStage({ panel }: { panel: Panel }) {
  return (
    <>
      <p className="small muted">
        Curto: 10 passos, só para ver se começa. Longo: 200 passos, de 20 minutos a mais de 1 hora,
        para ver se a placa enche.
      </p>
      <Problems panel={panel} />
      <Scope panel={panel} />
      <div className="actions">
        <Button
          variant="secondary"
          disabled={isBlocked(panel)}
          onClick={() => panel.start("ensaio")}
        >
          Ensaio curto
        </Button>
        <Button
          variant="primary"
          disabled={isBlocked(panel)}
          onClick={() => panel.start("ensaio-longo")}
        >
          Ensaio longo
        </Button>
      </div>
      <Current panel={panel} />
    </>
  );
}

export function TrainingStage({ panel }: { panel: Panel }) {
  return (
    <>
      <p className="small muted">
        Usa as frases geradas mais as suas de treino, e no fim passa as provas. O último levou
        13h19; com o CRUD são mais frases, então espere pelo menos metade a mais. Salva a cada 200
        ajustes: dá para pausar e continuar depois. O modelo em uso não é trocado.
      </p>
      <Problems panel={panel} />
      <Scope panel={panel} />
      <div className="actions">
        <Button variant="primary" disabled={isBlocked(panel)} onClick={() => panel.start("treino")}>
          Treino completo
        </Button>
      </div>
      <Current panel={panel} />
      <RunHistory
        runs={panel.listed}
        {...(panel.shownRun && { chosenId: panel.shownRun.id })}
        onChoose={panel.choose}
      />
    </>
  );
}

const decimal = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 4 });

export function ValidationStage({ runs }: { runs: RunDto[] }) {
  const measured = runs.find((run) => run.validation.length > 0);
  return (
    <>
      <p>
        Treino do modelo atual: erro <strong>0,0046</strong> na 1ª época e <strong>0,0015</strong>{" "}
        na 2ª.
      </p>
      {measured ? (
        <p>
          Treino de {startedText(measured)}:{" "}
          {measured.validation.map(({ step, loss }, index) => (
            <span key={step}>
              {index > 0 ? " · " : ""}
              época {index + 1}: <strong>{decimal(loss)}</strong>
            </span>
          ))}
        </p>
      ) : (
        <p className="small muted">Os números aparecem aqui quando um treino fechar uma época.</p>
      )}
    </>
  );
}

export function ExamStage({ current, runs }: { current: Score | null; runs: RunDto[] }) {
  const graded = runs.find((run) => run.score);
  return (
    <>
      {current ? (
        <p>
          Modelo atual na prova: <strong>{scoreText(current)}</strong>
        </p>
      ) : null}
      {graded?.score ? (
        <p>
          Treino de {startedText(graded)}: <strong>{scoreText(graded.score)}</strong>
        </p>
      ) : (
        <p className="small muted">O treino completo passa a prova sozinho, no fim.</p>
      )}
      {graded?.crudScore ? (
        <p>
          Nas operações novas: <strong>{scoreText(graded.crudScore)}</strong>
        </p>
      ) : null}
      {graded?.mineScore ? (
        <p>
          Nas suas frases: <strong>{scoreText(graded.mineScore)}</strong>
          {graded.currentMineScore
            ? ` · o modelo atual fez ${scoreText(graded.currentMineScore)}`
            : ""}
        </p>
      ) : null}
    </>
  );
}
