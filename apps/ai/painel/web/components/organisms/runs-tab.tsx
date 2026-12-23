import { usePanel } from "../../hooks/use-panel.ts";
import { panelApi } from "../../infra/panel-api.ts";
import { RunDetail } from "./run-detail.tsx";
import { RunHistory } from "./run-history.tsx";
import { RunLauncher } from "./run-launcher.tsx";

export function RunsTab() {
  const { panel, log, error, shownRun, runningRun, choose, start, stop } = usePanel(panelApi);
  return (
    <>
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
    </>
  );
}
