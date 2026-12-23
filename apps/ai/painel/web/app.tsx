import { RunDetail } from "./components/organisms/run-detail.tsx";
import { RunHistory } from "./components/organisms/run-history.tsx";
import { RunLauncher } from "./components/organisms/run-launcher.tsx";
import { usePanel } from "./hooks/use-panel.ts";
import { panelApi } from "./infra/panel-api.ts";

export function App() {
  const { panel, log, error, shownRun, runningRun, choose, start, stop } = usePanel(panelApi);
  return (
    <main className="panel">
      <h1 className="app-title">Treino da IA</h1>
      {error ? (
        <p className="chip" data-tone="neg" role="alert">
          {error}
        </p>
      ) : null}
      <RunLauncher
        disabled={!panel || runningRun !== null || panel.problems.length > 0}
        currentModelScore={panel?.currentModelScore ?? null}
        problems={panel?.problems ?? []}
        onStart={start}
      />
      {shownRun ? <RunDetail run={shownRun} log={log} onStop={stop} /> : null}
      <RunHistory
        runs={panel?.runs ?? []}
        {...(shownRun && { chosenId: shownRun.id })}
        onChoose={choose}
      />
    </main>
  );
}
