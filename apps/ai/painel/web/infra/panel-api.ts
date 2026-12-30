import type { DataDto, Phrase } from "../../shared/phrases.ts";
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
  start: (kind: RunKind, crud: boolean) => request("/api/runs", { kind, crud }),
  stop: (id: string) => request(`/api/runs/${id}/parar`, {}),
  pause: (id: string) => request(`/api/runs/${id}/pausar`, {}),
  resume: (id: string) => request(`/api/runs/${id}/continuar`, {}),
  readData: () => request<DataDto>("/api/dados"),
  importPhrases: () => request<{ added: number }>("/api/frases/trazer", {}),
  savePhrase: ({ id, itens, use }: Phrase) => request("/api/frases/salvar", { id, itens, use }),
  generateByCode: () => request("/api/variantes/codigo", {}),
  rewriteWithAi: () => request("/api/variantes/reescrever", {}),
  reviewVariants: (discard: string[], approveRest: boolean) =>
    request("/api/variantes/revisar", { discard, approveRest }),
};

export type PanelApi = typeof panelApi;
