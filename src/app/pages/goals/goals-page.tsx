import { Icon } from "@/app/components/icon";
import { GoalCard } from "@/app/pages/goals/components/goal-card";
import { HorizonTabs } from "@/app/pages/goals/components/horizon-tabs";
import { NewGoalSheet } from "@/app/pages/goals/components/new-goal-sheet";
import { useGoalsPage } from "./use-goals-page";

const HINT_BY_HORIZON = {
  short: "Até 3 meses. Guarde um pouco por semana.",
  long: "Mais de 3 meses. Pequenos aportes por mês, acompanhados pelo ritmo necessário.",
} as const;

export function GoalsPage() {
  const { state, view, controls } = useGoalsPage();

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col">
      <header className="app-header">
        <div>
          <div className="app-eyebrow">
            <span>O que quero alcançar</span>
          </div>
          <h1 className="app-title">Metas</h1>
        </div>
      </header>

      <main className="flex flex-col gap-section px-4 pb-40 pt-1.5">
        {state.status === "loading" ? <p className="text-small text-ink-2">Carregando…</p> : null}

        {state.status === "error" ? (
          <div className="card">
            <div className="empty">
              <strong>Não foi possível carregar as metas</strong>
              Feche e abra o app de novo.
            </div>
          </div>
        ) : null}

        {view === null ? null : (
          <>
            <HorizonTabs value={view.horizon} onChange={controls.selectHorizon} />
            <p className="small muted">{HINT_BY_HORIZON[view.horizon]}</p>

            {view.cards.length === 0 ? (
              <div className="card">
                <div className="empty">
                  <strong>Nenhuma meta aqui</strong>
                  Crie uma meta para acompanhar quanto falta.
                </div>
              </div>
            ) : (
              view.cards.map((card) => (
                <GoalCard
                  key={card.id}
                  card={card}
                  isExpanded={state.expandedGoalId === card.id}
                  onToggle={() => controls.toggleGoal(card.id)}
                />
              ))
            )}

            <button
              className="btn btn-secondary btn-block"
              type="button"
              onClick={controls.openNewGoal}
            >
              <Icon name="plus" size={18} /> Nova meta
            </button>
          </>
        )}
      </main>

      {state.isNewGoalOpen ? <NewGoalSheet onClose={controls.closeNewGoal} /> : null}
    </div>
  );
}
