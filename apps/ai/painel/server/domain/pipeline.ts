// Os comandos de um run. São fixos: nada que vem da tela entra na linha de comando.
import { join } from "node:path";
import type { RunKind } from "../../shared/run.ts";
import type { Config } from "../config.ts";

export type Step = {
  name: string;
  command: string;
  args: string[];
  /** Só na etapa que pausa e continua: o que ela recebe a mais ao continuar. */
  resumeArgs?: string[];
};

/** O código de saída com que `treinar.py` diz que pausou. */
export const PAUSED_EXIT = 3;
export const TRAINING_STEP = "Treinar";
const WEIGHTS_FOLDER = "pecas";
/** Os mesmos nomes que `treinar.py` usa ao lado de `--saida`. */
export const PAUSE_FILE = `${WEIGHTS_FOLDER}.pausar`;
export const CHECKPOINT_FILES = ["-checkpoint", "-checkpoint-anterior"].map(
  (suffix) => `${WEIGHTS_FOLDER}${suffix}/estado.pt`,
);

const SCRIPTS = "apps/ai/treino";
const TRAINING_PHRASES = "8000";
const REHEARSAL_STEPS = { ensaio: "10", "ensaio-longo": "200" };
/** Uma frase por vez, ajustando a cada 8: é o que coube nos 8 GB da placa. */
const BATCH = ["--lote", "1", "--acumula", "8"];
const EPOCHS = "2";

/** O que há das suas frases neste run. */
export type OwnData = { hasTraining: boolean; hasExam: boolean; hasCurrent: boolean };

export function stepsFor(
  kind: RunKind,
  runId: string,
  folder: string,
  config: Config,
  own: OwnData,
): Step[] {
  const node = (name: string, script: string, ...args: string[]): Step => ({
    name,
    command: process.execPath,
    args: [`${SCRIPTS}/${script}`, ...args],
  });
  const python = (name: string, script: string, ...args: string[]): Step => ({
    name,
    command: config.python,
    args: [`${SCRIPTS}/modelo/${script}`, ...args],
  });

  const data = join(folder, "dados");
  const weights = join(folder, WEIGHTS_FOLDER);
  const train = (...extra: string[]) =>
    python(
      kind === "treino" ? TRAINING_STEP : "Ensaiar",
      "treinar.py",
      "--modelo",
      config.modelFolder,
      "--dados",
      data,
      "--saida",
      weights,
      ...BATCH,
      ...(config.vramLimit ? ["--teto-vram", config.vramLimit] : []),
      ...extra,
    );
  const writeData = node(
    "Gerar frases",
    "gerador/escrever-dados.mjs",
    data,
    TRAINING_PHRASES,
    ...(own.hasTraining ? [`--extras=${join(folder, TRAINING_FILE)}`] : []),
    ...(own.hasExam ? [`--reservadas=${join(folder, EXAM_FILE)}`] : []),
  );

  if (kind !== "treino") return [writeData, train("--passos", REHEARSAL_STEPS[kind])];

  /** Uma prova são três etapas: preparar os pedidos, o modelo responder e dar a nota. */
  const exam = (who: string, set: string[], adapter: string, scoreFile: string): Step[] => {
    const requests = join(folder, `pedidos-${scoreFile}`);
    const answers = join(folder, `respostas-${scoreFile}`);
    const judge = (name: string, ...args: string[]) =>
      node(name, "prova/avaliar-chat.mjs", ...set, ...args);
    return [
      judge(`Preparar ${who}`, `--exportar=${requests}`),
      python(
        `Responder ${who}`,
        "responder.py",
        "--modelo",
        config.modelFolder,
        "--adaptador",
        adapter,
        "--pedidos",
        requests,
        "--saida",
        answers,
      ),
      judge(
        `Dar a nota de ${who}`,
        `--respostas=${answers}`,
        `--rotulo=${runId}`,
        `--saida=${join(folder, scoreFile)}`,
      ),
    ];
  };

  const mine = ["--conjunto=dono", `--dono=${join(folder, EXAM_FILE)}`];
  return [
    writeData,
    { ...train("--epocas", EPOCHS), resumeArgs: ["--retomar"] },
    ...exam("a prova", ["--conjunto=prova"], weights, SCORE_FILE),
    ...(own.hasExam ? exam("as suas frases", mine, weights, MINE_SCORE_FILE) : []),
    ...(own.hasExam && own.hasCurrent
      ? exam("o modelo atual", mine, config.currentAdapter, CURRENT_SCORE_FILE)
      : []),
  ];
}

export const TRAINING_FILE = "minhas-treino.json";
export const EXAM_FILE = "minhas-prova.json";
export const SCORE_FILE = "nota.json";
export const MINE_SCORE_FILE = "nota-minhas.json";
export const CURRENT_SCORE_FILE = "nota-minhas-atual.json";
