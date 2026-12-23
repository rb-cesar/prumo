// Os comandos de um run. São fixos: nada que vem da tela entra na linha de comando.
import { join } from "node:path";
import type { RunKind } from "../../shared/run.ts";
import type { Config } from "../config.ts";

export type Step = { name: string; command: string; args: string[] };

const SCRIPTS = "doc/experiments/ia-local/gastos";
const TRAINING_PHRASES = "8000";
const REHEARSAL_STEPS = "10";
/** Uma frase por vez, ajustando a cada 8: é o que coube nos 8 GB da placa. */
const BATCH = ["--lote", "1", "--acumula", "8"];
const EPOCHS = "2";

export function stepsFor(kind: RunKind, runId: string, folder: string, config: Config): Step[] {
  const node = (name: string, script: string, ...args: string[]): Step => ({
    name,
    command: process.execPath,
    args: [`${SCRIPTS}/${script}`, ...args],
  });
  const python = (name: string, script: string, ...args: string[]): Step => ({
    name,
    command: config.python,
    args: [`${SCRIPTS}/treino/${script}`, ...args],
  });

  const data = join(folder, "dados");
  const weights = join(folder, "pecas");
  const train = (...extra: string[]) =>
    python(
      kind === "ensaio" ? "Ensaiar" : "Treinar",
      "treinar.py",
      "--modelo",
      config.modelFolder,
      "--dados",
      data,
      "--saida",
      weights,
      ...BATCH,
      ...extra,
    );
  const writeData = node("Gerar frases", "treino/escrever-dados.mjs", data, TRAINING_PHRASES);

  if (kind === "ensaio") return [writeData, train("--passos", REHEARSAL_STEPS)];

  const requests = join(folder, "pedidos.json");
  const answers = join(folder, "respostas.json");
  const exam = (name: string, ...args: string[]) =>
    node(name, "avaliar-chat.mjs", "--conjunto=prova", ...args);
  return [
    writeData,
    train("--epocas", EPOCHS),
    exam("Preparar a prova", `--exportar=${requests}`),
    python(
      "Responder a prova",
      "responder.py",
      "--modelo",
      config.modelFolder,
      "--adaptador",
      weights,
      "--pedidos",
      requests,
      "--saida",
      answers,
    ),
    exam(
      "Dar a nota",
      `--respostas=${answers}`,
      `--rotulo=${runId}`,
      `--saida=${join(folder, SCORE_FILE)}`,
    ),
  ];
}

export const SCORE_FILE = "nota.json";
