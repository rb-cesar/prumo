// O que a API e a tela trocam.

/** `ensaio` mede velocidade e memória em poucos passos e não salva o modelo; `treino` é o completo. */
export const RUN_KINDS = ["ensaio", "treino"] as const;
export type RunKind = (typeof RUN_KINDS)[number];

export type RunStatus = "rodando" | "concluido" | "falhou" | "parado" | "interrompido";

export type Score = { right: number; total: number };

export type Progress = { done: number; total: number };

export type RunDto = {
  id: string;
  kind: RunKind;
  status: RunStatus;
  startedAt: string;
  finishedAt: string | null;
  /** Os nomes das etapas, na ordem, e em qual o run está (ou parou). */
  steps: string[];
  currentStep: number;
  /** Andamento dentro da etapa atual, quando o script informa. */
  progress: Progress | null;
  score: Score | null;
  /** Nas suas frases de prova: o modelo novo e o atual. */
  mineScore: Score | null;
  currentMineScore: Score | null;
};

export type PanelDto = {
  runs: RunDto[];
  /** A nota do modelo em uso hoje, na mesma prova. */
  currentModelScore: Score | null;
  /** O que falta no PC para um run funcionar. */
  problems: string[];
};

export type RunLogDto = { text: string };
