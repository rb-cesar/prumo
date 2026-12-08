/* Preparação de todos os testes: ninguém abre o banco do aparelho nem o modelo do chat. */

import { afterEach, beforeEach, vi } from "vitest";
import { testPlanDrafter } from "./chat-engine";
import { testAppDatabase } from "./test-app-database";

vi.mock("@/infra/database/app-database", async () => {
  const { testAppDatabase } = await import("./test-app-database");
  return { appDatabase: testAppDatabase };
});

vi.mock("@/infra/chat-engines/plan-drafter-factory", async () => {
  const { testPlanDrafter } = await import("./chat-engine");
  return {
    PlanDrafterFactory: class {
      create() {
        return testPlanDrafter;
      }
    },
  };
});

beforeEach(() => {
  testAppDatabase.reset();
  testPlanDrafter.reset();
});
/** Quem simula a data não precisa lembrar de desfazer. */
afterEach(() => {
  vi.useRealTimers();
});
