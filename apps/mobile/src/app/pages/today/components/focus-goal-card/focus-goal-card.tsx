import type { FocusGoalView } from "./focus-goal-card.mapper";

export function FocusGoalCard({ goal }: { goal: FocusGoalView }) {
  return (
    <section>
      <h2 className="section-title">
        <span>Meta em foco</span>
      </h2>
      {goal.status === "in-focus" ? (
        <div className="card stack">
          <div className="row between">
            <strong>{goal.title}</strong>
            <span className="display-number">{goal.percentText}</span>
          </div>
          <span className="bar block">
            <span style={{ width: `${Math.round(goal.ratio * 100)}%` }} />
          </span>
          <div className="goal-line">
            <span>{goal.savedText}</span>
            <span>{goal.timeLeftText}</span>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="empty">
            <strong>
              {goal.status === "all-completed" ? "Todas as metas concluídas" : "Nenhuma meta ainda"}
            </strong>
            Crie uma meta na aba Metas.
          </div>
        </div>
      )}
    </section>
  );
}
