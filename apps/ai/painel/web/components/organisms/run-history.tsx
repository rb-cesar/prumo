import type { RunDto } from "../../../shared/run.ts";
import {
  durationText,
  runLabel,
  STATUS_DISPLAYS,
  scoreText,
  startedText,
} from "../../run-texts.ts";
import { Chip } from "../atoms/chip.tsx";

type RunHistoryProps = { runs: RunDto[]; chosenId?: string; onChoose: (id: string) => void };

export function RunHistory({ runs, chosenId, onChoose }: RunHistoryProps) {
  return (
    <div>
      <h3 className="section-title">
        Treinos feitos <span className="count">{runs.length}</span>
      </h3>
      <div className="card flush run-list">
        {runs.length === 0 ? <p className="empty">Nenhum treino ainda.</p> : null}
        {runs.map((run) => (
          <button
            key={run.id}
            type="button"
            className="run-row row between"
            aria-pressed={run.id === chosenId}
            onClick={() => onChoose(run.id)}
          >
            <span className="grow">
              <strong>{runLabel(run)}</strong>
              <span className="tiny">
                {" "}
                {startedText(run)} · {durationText(run, new Date())}
              </span>
            </span>
            {run.score ? <Chip label={scoreText(run.score)} /> : null}
            <Chip {...STATUS_DISPLAYS[run.status]} />
          </button>
        ))}
      </div>
    </div>
  );
}
