import type { Migration } from "./migration-runner";

const migrationFiles = import.meta.glob<string>("../../../migrations/*.sql", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Migrações da pasta `migrations/`, as mesmas no app e nos testes. */
export const bundledMigrations: Migration[] = Object.entries(migrationFiles).map(
  ([filePath, sql]) => ({ name: filePath.split("/").pop() ?? filePath, sql }),
);
