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
  phrasesFolder: string;
  /** As peças do modelo em uso, para comparar com o novo nas suas frases. */
  currentAdapter: string;
  /** GB da placa que o treino pode usar; `null` deixa o `treinar.py` decidir. */
  vramLimit: string | null;
  apiUrl: string;
  apiKey: string | null;
  ollamaUrl: string;
  ollamaModel: string;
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
    phrasesFolder: join(trainingRoot, "frases"),
    currentAdapter: join(trainingRoot, "saida/chat-1"),
    vramLimit: Number(env.PRUMO_TETO_VRAM) > 0 ? String(Number(env.PRUMO_TETO_VRAM)) : null,
    apiUrl: env.PRUMO_API_URL ?? "http://127.0.0.1:3000",
    apiKey: env.PRUMO_API_CHAVE || null,
    ollamaUrl: env.PRUMO_OLLAMA_URL ?? "http://127.0.0.1:11434",
    ollamaModel: env.PRUMO_OLLAMA_MODELO ?? "qwen2.5:7b",
  };
}
