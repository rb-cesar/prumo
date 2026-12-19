import { ApplicationError } from "../helpers/application-error.ts";
import { readConfig } from "../infra/config.ts";
import { connectDatabase } from "../infra/database/database.ts";
import { SystemClock } from "../infra/system-clock.ts";
import { AccessKeyMapper } from "../mappers/access-key.mapper.ts";
import { PostgresAccessKeyRepository } from "../repositories/access-key.repository.ts";
import { type AccessKeyRefusal, AccessKeyService } from "../services/access-key.service.ts";

const REFUSAL_TEXTS: Record<AccessKeyRefusal, string> = {
  "device-name-required": 'Diga o nome do aparelho, por exemplo: "Meu celular".',
  "device-already-has-key":
    "Esse aparelho já tem uma chave. Cancele a antiga antes de criar outra.",
  "access-key-not-found": "Nenhuma chave ativa com esse nome de aparelho.",
};

const [action, ...nameParts] = process.argv.slice(2);
const deviceName = nameParts.join(" ");

const config = readConfig(process.env);
const database = connectDatabase(config.databaseUrl);
const accessKeyService = new AccessKeyService(
  new PostgresAccessKeyRepository(database, new AccessKeyMapper()),
  new SystemClock(config.timeZone),
);

try {
  if (action === "create") {
    const key = await accessKeyService.create(deviceName);
    console.log(`Chave de "${deviceName}". Guarde agora: ela não aparece de novo.\n\n${key}\n`);
  } else if (action === "revoke") {
    await accessKeyService.revoke(deviceName);
    console.log(`A chave de "${deviceName}" foi cancelada.`);
  } else {
    throw new Error("Use: access-key.ts <create|revoke> <nome do aparelho>");
  }
} catch (error) {
  if (!(error instanceof ApplicationError)) throw error;
  console.error(REFUSAL_TEXTS[error.reason as AccessKeyRefusal]);
  process.exitCode = 1;
} finally {
  await database.end();
}
