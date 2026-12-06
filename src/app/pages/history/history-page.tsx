import { CyclesView } from "@/app/pages/history/components/cycles-view";
import { MonthsView } from "@/app/pages/history/components/months-view";
import { TimelineView } from "@/app/pages/history/components/timeline-view";
import { ViewTabs } from "@/app/pages/history/components/view-tabs";
import { useHistoryPage } from "./use-history-page";

export function HistoryPage() {
  const { state, view, controls } = useHistoryPage();

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col">
      <header className="app-header">
        <div>
          <div className="app-eyebrow">
            <span>Memória</span>
          </div>
          <h1 className="app-title">Histórico</h1>
          <p className="app-subtitle">Como você chegou até aqui</p>
        </div>
      </header>

      <main className="flex flex-col gap-section px-4 pb-40 pt-1.5">
        {state.status === "loading" ? <p className="text-small text-ink-2">Carregando…</p> : null}

        {state.status === "error" ? (
          <div className="card">
            <div className="empty">
              <strong>Não foi possível carregar o histórico</strong>
              Feche e abra o app de novo.
            </div>
          </div>
        ) : null}

        {view === null ? null : (
          <>
            <ViewTabs value={state.tab} onChange={controls.selectTab} />
            {state.tab === "months" ? <MonthsView months={view.months} /> : null}
            {state.tab === "cycles" ? <CyclesView cycles={view.cycles} /> : null}
            {state.tab === "timeline" ? (
              <TimelineView timeline={view.timeline} onShowMore={controls.showMoreTimeline} />
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
