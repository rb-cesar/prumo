import type { PanelDto, RunKind, RunLogDto } from "../../shared/run.ts";

async function request<Body>(path: string, body?: object): Promise<Body> {
  const response = await fetch(
    path,
    body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  const answer = await response.json();
  if (!response.ok) throw new Error(answer.error ?? "O painel recusou o pedido.");
  return answer;
}

export const panelApi = {
  read: () => request<PanelDto>("/api/painel"),
  readLog: (id: string) => request<RunLogDto>(`/api/runs/${id}/log`),
  start: (kind: RunKind) => request("/api/runs", { kind }),
  stop: (id: string) => request(`/api/runs/${id}/parar`, {}),
};

export type PanelApi = typeof panelApi;
