import type { GoalHorizon } from "@prumo/shared/schemas/goal.schema";
import { Button } from "@/app/components/atoms/button";
import { Icon } from "@/app/components/atoms/icon";
import { PageHeader } from "@/app/components/molecules/page-header";
import { Segmented } from "@/app/components/molecules/segmented";
import { GoalCard } from "@/app/pages/goals/components/goal-card";
import { NewGoalSheet } from "@/app/pages/goals/components/new-goal-sheet";
import { useGoalsPage } from "./use-goals-page";

const HORIZON_OPTIONS: Array<{ value: GoalHorizon; label: string }> = [
  { value: "short", label: "Curto prazo" },
  { value: "long", label: "Longo prazo" },
];

const HINT_BY_HORIZON = {
  short: "Até 3 meses. Guarde um pouco por semana.",
  long: "Mais de 3 meses. Pequenos aportes por mês, acompanhados pelo ritmo necessário.",
} as const;

export function GoalsPage() {
  const { state, view, controls } = useGoalsPage();

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col">
      <PageHeader>
        <PageHeader.Eyebrow>O que quero alcançar</PageHeader.Eyebrow>
        <PageHeader.Title>Metas</PageHeader.Title>
      </PageHeader>

      <main className="flex flex-col gap-section px-4 pb-40 pt-1.5">
        {state.status === "loading" ? <p className="text-small text-ink-2">Carregando…</p> : null}

        {state.status === "error" ? (
          <>
            <div className="card">
              <div className="empty">
                <strong>Não foi possível carregar as metas</strong>
                Confira a internet e tente de novo.
              </div>
            </div>
            <Button variant="secondary" onClick={controls.reload}>
              Tentar de novo
            </Button>
          </>
        ) : null}

        {view === null ? null : (
          <>
            <Segmented
              kind="tabs"
              label="Horizonte das metas"
              options={HORIZON_OPTIONS}
              value={view.horizon}
              onChange={controls.selectHorizon}
            />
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

            <Button variant="secondary" onClick={controls.openNewGoal}>
              <Icon name="plus" size={18} /> Nova meta
            </Button>
          </>
        )}
      </main>

      {state.isNewGoalOpen ? <NewGoalSheet onClose={controls.closeNewGoal} /> : null}
    </div>
  );
}
