import { Chip } from "@/app/components/atoms/chip";
import { Icon } from "@/app/components/atoms/icon";
import type { FlowRunView } from "@/app/shared/flow-run-display";

/** Uma execução: quando, de qual fluxo, o que deu e, se falhou, como tentar de novo. */
export function RunCard({ run, onRetry }: { run: FlowRunView; onRetry: () => void }) {
  return (
    <article className="card run-card">
      <span className="list-row-icon">
        <Icon name={run.icon} size={19} />
      </span>
      <div className="grow">
        <div className="row between">
          <span className="tiny">{run.timeText}</span>
          <Chip {...run.chip} />
        </div>
        <h3 className="list-row-title">{run.flowName}</h3>
        <p className="small muted">{run.detail}</p>
        {run.failedStepIds.length === 0 ? null : (
          <button className="btn btn-secondary btn-block mt-2.5" type="button" onClick={onRetry}>
            Tentar só o que faltou
          </button>
        )}
      </div>
    </article>
  );
}
