import { useCallback, useEffect, useState } from "react";
import type { PanelDto, RunKind } from "../../shared/run.ts";
import type { PanelApi } from "../infra/panel-api.ts";

const REFRESH_MS = 2_000;

/** O estado do painel, lido de tempos em tempos, e o registro do run escolhido. */
export function usePanel(api: PanelApi, kinds: readonly RunKind[]) {
  const [panel, setPanel] = useState<PanelDto | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [log, setLog] = useState("");
  const [crud, setCrud] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const read = await api.read();
      setPanel(read);
      const listed = read.runs.filter((run) => kinds.includes(run.kind));
      const id = (listed.find((run) => run.id === chosenId) ?? listed[0])?.id;
      setLog(id ? (await api.readLog(id)).text : "");
      setConnectionError(null);
    } catch {
      setConnectionError("Sem resposta do painel. Ele ainda está rodando no terminal?");
    }
  }, [api, chosenId, kinds]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const act = async (action: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await action();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Não deu certo.");
    }
    await refresh();
  };

  const runs = panel?.runs ?? [];
  const listed = runs.filter((run) => kinds.includes(run.kind));
  return {
    panel,
    listed,
    log,
    error: actionError ?? connectionError,
    shownRun: listed.find((run) => run.id === chosenId) ?? listed[0] ?? null,
    runningRun: runs.find((run) => run.status === "rodando") ?? null,
    choose: setChosenId,
    /** O que o próximo ensaio ou treino ensina. */
    crud,
    setCrud,
    start: (kind: RunKind) => {
      setChosenId(null);
      return act(() => api.start(kind, crud));
    },
    stop: (id: string) => act(() => api.stop(id)),
    pause: (id: string) => act(() => api.pause(id)),
    resume: (id: string) => act(() => api.resume(id)),
  };
}
