// O que a API e a tela trocam.

/**
 * Os ensaios rodam poucos passos e não salvam o modelo; `treino` é o completo. O ensaio longo passa dos cem
 * passos, onde a placa já encheu uma vez.
 */
export const RUN_KINDS = ["ensaio", "ensaio-longo", "treino"] as const;
export type RunKind = (typeof RUN_KINDS)[number];

export type RunStatus = "rodando" | "concluido" | "falhou" | "parado" | "pausado" | "interrompido";

export type Score = { right: number; total: number };

export type Progress = { done: number; total: number };

export type RunDto = {
  id: string;
  kind: RunKind;
  /** O modelo deste run também pesquisa, muda e apaga. */
  crud: boolean;
  status: RunStatus;
  startedAt: string;
  finishedAt: string | null;
  /** Os nomes das etapas, na ordem, e em qual o run está (ou parou). */
  steps: string[];
  currentStep: number;
  /** Andamento dentro da etapa atual, quando o script informa. */
  progress: Progress | null;
  /** Está treinando e aceita um pedido de pausa. */
  canPause: boolean;
  /** Parou no meio e há um ponto de salvamento de onde continuar. */
  canResume: boolean;
  score: Score | null;
  /** Só no CRUD: a prova de pesquisar, mudar, apagar e criar milestone. */
  crudScore: Score | null;
  /** Nas suas frases de prova: o modelo novo e o atual. */
  mineScore: Score | null;
  currentMineScore: Score | null;
  /** O erro nas frases de validação, ao fim de cada época. */
  validation: { step: number; loss: number }[];
};

export type PanelDto = {
  runs: RunDto[];
  /** A nota do modelo em uso hoje, na mesma prova. */
  currentModelScore: Score | null;
  /** O que falta no PC para um run funcionar. */
  problems: string[];
};

export type RunLogDto = { text: string };
