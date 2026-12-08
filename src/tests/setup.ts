/* Preparação de todos os testes: ninguém abre o banco do aparelho. */

import { afterEach, beforeEach, vi } from "vitest";
import { testAppDatabase } from "./test-app-database";

vi.mock("@/infra/database/app-database", async () => {
  const { testAppDatabase } = await import("./test-app-database");
  return { appDatabase: testAppDatabase };
});

beforeEach(() => testAppDatabase.reset());
/** Quem simula a data não precisa lembrar de desfazer. */
afterEach(() => {
  vi.useRealTimers();
});
