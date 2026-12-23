// Os caminhos do PC. Tudo pode ser trocado em apps/ai/.env.
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type Config = {
  port: number;
  repositoryRoot: string;
  webFolder: string;
  python: string;
  modelFolder: string;
  runsFolder: string;
};

export function readConfig(env: NodeJS.ProcessEnv): Config {
  const trainingRoot = env.PRUMO_TREINO ?? "D:/ia/prumo-treino";
  return {
    port: Number(env.PRUMO_PAINEL_PORTA ?? 4310),
    repositoryRoot: resolve(fileURLToPath(new URL("../../../..", import.meta.url))),
    webFolder: fileURLToPath(new URL("../web/dist", import.meta.url)),
    python: env.PRUMO_PYTHON ?? join(trainingRoot, "venv/Scripts/python.exe"),
    modelFolder: join(trainingRoot, "modelo"),
    runsFolder: join(trainingRoot, "runs"),
  };
}
