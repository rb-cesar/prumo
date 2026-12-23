import type { RunDto, RunKind, RunStatus, Score } from "../shared/run.ts";

export const KIND_LABELS: Record<RunKind, string> = {
  ensaio: "Ensaio curto",
  "ensaio-longo": "Ensaio longo",
  treino: "Treino",
};

export const STATUS_DISPLAYS: Record<RunStatus, { label: string; tone: string }> = {
  rodando: { label: "Rodando", tone: "steel" },
  concluido: { label: "Concluído", tone: "pos" },
  falhou: { label: "Falhou", tone: "neg" },
  parado: { label: "Parado", tone: "near" },
  pausado: { label: "Pausado", tone: "steel" },
  interrompido: { label: "Interrompido", tone: "near" },
};

export const runLabel = ({ kind, crud }: RunDto) => `${KIND_LABELS[kind]}${crud ? " · CRUD" : ""}`;

export const scoreText = ({ right, total }: Score) => `${right} de ${total}`;

export const startedText = (run: RunDto) =>
  new Date(run.startedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

export function durationText(run: RunDto, now: Date): string {
  const end = run.finishedAt ? new Date(run.finishedAt) : now;
  const minutes = Math.max(0, Math.floor((end.getTime() - Date.parse(run.startedAt)) / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h${String(minutes % 60).padStart(2, "0")}` : `${minutes} min`;
}
