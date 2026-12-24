// Monta as peças e sobe o painel.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import type { RunKind } from "../shared/run.ts";
import { readConfig } from "./config.ts";
import { readScore } from "./domain/output.ts";
import { EXAM_FILE, stepsFor, TRAINING_FILE } from "./domain/pipeline.ts";
import { createRouter } from "./http/router.ts";
import { apiChatSource } from "./infra/chat-source.ts";
import { runProcess } from "./infra/process-runner.ts";
import { ollamaRewriter } from "./infra/rewriter.ts";
import { PhraseRepository } from "./repositories/phrase.repository.ts";
import { RunRepository } from "./repositories/run.repository.ts";
import { PhraseService } from "./services/phrase.service.ts";
import { RunService } from "./services/run.service.ts";
import { VariantService } from "./services/variant.service.ts";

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

const phraseRepository = new PhraseRepository(config.phrasesFolder);
const phraseService = new PhraseService(
  phraseRepository,
  apiChatSource(config.apiUrl, config.apiKey),
);
const variantService = new VariantService(
  phraseRepository,
  ollamaRewriter(config.ollamaUrl, config.ollamaModel),
);

/** Grava na pasta do run uma cópia das suas frases, como estavam ao começar; continuar usa a mesma. */
const prepareSteps = (kind: RunKind, id: string, folder: string, crud: boolean) => {
  const trainingFile = join(folder, TRAINING_FILE);
  const examFile = join(folder, EXAM_FILE);
  if (!existsSync(trainingFile)) {
    const datasets = phraseService.datasets();
    mkdirSync(folder, { recursive: true });
    writeFileSync(trainingFile, JSON.stringify(datasets.training));
    writeFileSync(examFile, JSON.stringify(datasets.exam));
  }
  const hasAny = (file: string) => JSON.parse(readFileSync(file, "utf8")).length > 0;
  const own = {
    hasTraining: hasAny(trainingFile),
    hasExam: hasAny(examFile),
    hasCurrent: existsSync(config.currentAdapter),
  };
  return stepsFor(kind, id, folder, config, own, crud);
};

const service = new RunService({
  repository,
  runner: runProcess,
  stepsFor: prepareSteps,
  isGpuBusy: () => variantService.rewriteStatus().running,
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
    phraseService,
    phraseRepository,
    variantService,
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
