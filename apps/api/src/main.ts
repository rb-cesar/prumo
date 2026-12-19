import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { HealthController } from "./controllers/health.controller.ts";
import { readConfig } from "./infra/config.ts";
import { connectDatabase } from "./infra/database/database.ts";
import { SystemClock } from "./infra/system-clock.ts";
import { AccessKeyMapper } from "./mappers/access-key.mapper.ts";
import { PostgresAccessKeyRepository } from "./repositories/access-key.repository.ts";
import { AccessKeyService } from "./services/access-key.service.ts";

const config = readConfig(process.env);
const database = connectDatabase(config.databaseUrl);

const accessKeyRepository = new PostgresAccessKeyRepository(database, new AccessKeyMapper());
const accessKeyService = new AccessKeyService(accessKeyRepository, new SystemClock());

const app = createApp({ accessKeyService, healthController: new HealthController() });

const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`API no ar em http://localhost:${port}`);
});

/** A hospedagem avisa antes de desligar: termina os pedidos em andamento e solta o banco. */
function shutDown() {
  server.close(() => void database.end());
}
process.once("SIGINT", shutDown);
process.once("SIGTERM", shutDown);
