// Monta as peças e sobe o painel.
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { readConfig } from "./config.ts";
import { readScore } from "./domain/output.ts";
import { stepsFor } from "./domain/pipeline.ts";
import { createRouter } from "./http/router.ts";
import { runProcess } from "./infra/process-runner.ts";
import { RunRepository } from "./repositories/run.repository.ts";
import { RunService } from "./services/run.service.ts";

const config = readConfig(process.env);
const repository = new RunRepository(config.runsFolder);

/** A prova do modelo que o app usa hoje, medida no treino dele. */
const CURRENT_SCORE_FILE = "doc/experiments/ia-local/gastos/resultado-chat-prova-chat-1-q8.json";

const findProblems = () => {
  const required = { "o Python do treino": config.python, "o modelo": config.modelFolder };
  return Object.entries(required)
    .filter(([, path]) => !existsSync(path))
    .map(([what, path]) => `Não achei ${what} em ${path}.`);
};

const service = new RunService({
  repository,
  runner: runProcess,
  stepsFor: (kind, id, folder) => stepsFor(kind, id, folder, config),
  findProblems,
  workingFolder: config.repositoryRoot,
});

const readCurrentScore = () => {
  const file = join(config.repositoryRoot, CURRENT_SCORE_FILE);
  return existsSync(file) ? readScore(readFileSync(file, "utf8")) : null;
};

const server = createServer(
  createRouter({
    service,
    repository,
    readPanelExtras: () => ({
      currentModelScore: readCurrentScore(),
      problems: findProblems(),
    }),
    webFolder: config.webFolder,
    port: config.port,
  }),
);

server.listen(config.port, "127.0.0.1", () => {
  // Só depois de conseguir a porta: um segundo painel não pode marcar o run do primeiro.
  service.closeAbandonedRuns();
  console.log(`Painel de treino em http://127.0.0.1:${config.port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    service.stopAll();
    // Dá tempo de registrar o run como parado.
    setTimeout(() => process.exit(0), 500);
  });
}
