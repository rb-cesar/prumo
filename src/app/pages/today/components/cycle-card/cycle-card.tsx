import type { CycleProgressView } from "./cycle-progress";
import type { WeeklySpendingView } from "./weekly-spending";

type CycleCardProps = {
  cycle: CycleProgressView & { weeklySpending: WeeklySpendingView; isReviewed: boolean };
  onReview: () => void;
};

export function CycleCard({ cycle, onReview }: CycleCardProps) {
  return (
    <section className="card stack" aria-label="Ciclo atual">
      <div className="row between">
        <div>
          <div className="small font-semibold">Ciclo {cycle.cycleLabel}</div>
          <div className="tiny">{cycle.endsText}</div>
        </div>
        <span className="chip" data-tone="steel">
          {cycle.summaryText}
        </span>
      </div>
      <div>
        <div className="goal-line">
          <span>Tarefas concluídas</span>
          <strong>{cycle.donePercentText}%</strong>
        </div>
        <span className="bar mt-1.5 block">
          <span style={{ width: `${Math.round(cycle.doneRatio * 100)}%` }} />
        </span>
      </div>
      <div>
        <div className="goal-line">
          <span>Gasto do dia a dia na semana</span>
          <strong>
            {cycle.weeklySpending.spentText} de {cycle.weeklySpending.planText}
          </strong>
        </div>
        <span
          className="bar mt-1.5 block"
          data-tone={cycle.weeklySpending.tone === "ok" ? undefined : cycle.weeklySpending.tone}
        >
          <span style={{ width: `${Math.round(cycle.weeklySpending.fillRatio * 100)}%` }} />
        </span>
      </div>
      {cycle.isReviewed ? (
        <p className="small font-semibold text-pos-ink">Revisão do ciclo salva.</p>
      ) : (
        <button className="btn btn-secondary btn-block" type="button" onClick={onReview}>
          Fazer a revisão do ciclo
        </button>
      )}
    </section>
  );
}
