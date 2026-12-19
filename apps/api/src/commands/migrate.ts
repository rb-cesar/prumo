import { readConfig } from "../infra/config.ts";
import { connectDatabase } from "../infra/database/database.ts";
import { readMigrationFiles } from "../infra/database/migration-files.ts";
import { MigrationRunner } from "../infra/database/migration-runner.ts";

const database = connectDatabase(readConfig(process.env).databaseUrl);
try {
  const applied = await new MigrationRunner(database).run(await readMigrationFiles());
  console.log(
    applied.length === 0 ? "O banco já está em dia." : `Aplicadas: ${applied.join(", ")}`,
  );
} finally {
  await database.end();
}
