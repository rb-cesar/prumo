import { CompleteTaskSheet } from "@/app/components/complete-task-sheet";
import { AllowanceHero } from "@/app/pages/today/components/allowance-hero";
import { CycleCard } from "@/app/pages/today/components/cycle-card";
import { FocusGoalCard } from "@/app/pages/today/components/focus-goal-card";
import { FocusTaskRow } from "@/app/pages/today/components/focus-task-row";
import { ReviewSheet } from "@/app/pages/today/components/review-sheet";
import { useTodayPage } from "./use-today-page";

export function TodayPage() {
  const { state, view, completion, controls, actions } = useTodayPage();

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col">
      <header className="app-header">
        <div>
          <div className="app-eyebrow">
            <span>Visão do dia</span>
          </div>
          <h1 className="app-title">Hoje</h1>
          <p className="app-subtitle">{view?.dateText ?? " "}</p>
        </div>
      </header>

      <main className="flex flex-col gap-section px-4 pb-40 pt-1.5">
        {state.status === "loading" ? <p className="text-small text-ink-2">Carregando…</p> : null}

        {state.status === "error" ? (
          <div className="card">
            <div className="empty">
              <strong>Não foi possível carregar o dia</strong>
              Feche e abra o app de novo.
            </div>
          </div>
        ) : null}

        {view === null ? null : (
          <>
            <AllowanceHero hero={view.hero} />

            <section className="stats" aria-label="Situação em números">
              <div className="stat">
                <span className="stat-label">Saldo em conta</span>
                <span className="stat-value">{view.stats.accountBalanceText}</span>
              </div>
              <div className="stat">
                <span className="stat-label">A pagar em 7 dias</span>
                <span className="stat-value">{view.stats.dueSoonText}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Guardado no mês</span>
                <span className="stat-value">{view.stats.savedText}</span>
              </div>
            </section>

            <section>
              <h2 className="section-title">
                <span>
                  Para hoje <span className="count">{view.focusRows.length}</span>
                </span>
              </h2>
              {view.focusRows.length === 0 ? (
                <div className="card">
                  <div className="empty">
                    <strong>Nada pendente para hoje</strong>
                    Use o espaço para puxar algo do backlog.
                  </div>
                </div>
              ) : (
                <div className="card flush list">
                  {view.focusRows.map((row) => (
                    <FocusTaskRow key={row.id} row={row} onComplete={actions.completeTask} />
                  ))}
                </div>
              )}
            </section>

            <CycleCard cycle={view.cycle} onReview={controls.openReview} />

            <section>
              <h2 className="section-title">
                <span>Próximos 7 dias</span>
              </h2>
              {view.upcomingRows.length === 0 ? (
                <div className="card">
                  <div className="empty">
                    <strong>Nenhum vencimento nos próximos 7 dias</strong>
                    Aproveite para adiantar algo.
                  </div>
                </div>
              ) : (
                <div className="card flush list">
                  {view.upcomingRows.map((row) => (
                    <div key={row.id} className="task-row">
                      <div className="tiny numeric w-[58px] flex-none">{row.dayText}</div>
                      <div className="grow task-title">{row.title}</div>
                      {row.amountText === null ? null : (
                        <strong
                          className={`numeric small ${row.direction === "income" ? "text-pos-ink" : ""}`}
                        >
                          {row.amountText}
                        </strong>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <FocusGoalCard goal={view.focusGoal} />
          </>
        )}
      </main>

      {state.isReviewOpen && view !== null ? (
        <ReviewSheet summary={view.reviewSummary} onClose={controls.closeReview} />
      ) : null}

      {completion === null ? null : (
        <CompleteTaskSheet
          pending={completion.pending}
          today={completion.today}
          onChoose={completion.choose}
          onCancel={completion.cancel}
        />
      )}
    </div>
  );
}
