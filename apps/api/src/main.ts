import { serve } from "@hono/node-server";
import { composeApi } from "./compose.ts";
import { readConfig } from "./infra/config.ts";
import { connectDatabase } from "./infra/database/database.ts";
import { repeatEvery } from "./infra/repeating-timer.ts";
import { WorkerScriptSandbox } from "./infra/script-sandbox/worker-script-sandbox.ts";
import { SystemClock } from "./infra/system-clock.ts";

/* A API no PC. A publicada é a de `worker.ts`. */

/** De quanto em quanto tempo se confere se chegou a hora da rotina. */
const ROUTINE_CHECK_IN_MS = 60_000;

const config = readConfig(process.env);
const database = connectDatabase(config.databaseUrl);
const { app, routineService } = composeApi({
  database,
  clock: new SystemClock(config.timeZone),
  ai: config.ai,
  interpreter: null,
  scripts: new WorkerScriptSandbox(),
  transcriber: null,
  google: config.google,
  summarizer: null,
  inbox: null,
});

const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`API no ar em http://localhost:${port}`);
});

/** Ao subir, a rotina atende o horário que passou com a API parada. */
const stopRoutine = repeatEvery(ROUTINE_CHECK_IN_MS, () => routineService.runIfDue());

/** Termina os pedidos em andamento antes de fechar o banco. */
function shutDown() {
  stopRoutine();
  server.close(() => void database.end());
}
process.once("SIGINT", shutDown);
process.once("SIGTERM", shutDown);
