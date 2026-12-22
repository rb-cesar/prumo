/* Preparação de todos os testes: ninguém abre o banco do aparelho nem o modelo do
 * chat, nem mostra avisos do celular. */

import { afterEach, beforeEach, vi } from "vitest";
import { testPlanDrafter } from "./chat-engine";
import { testNotifier } from "./notifier";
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

vi.mock("@/infra/notifier/local-notifier", async () => {
  const { testNotifier } = await import("./notifier");
  return {
    LocalNotifier: class {
      askPermission = () => testNotifier.askPermission();
      send = testNotifier.send.bind(testNotifier);
    },
  };
});

vi.mock("@/infra/script-sandbox/worker-script-sandbox", async () => {
  const { TestScriptSandbox } = await import("./script-sandbox");
  return { WorkerScriptSandbox: TestScriptSandbox };
});

beforeEach(() => {
  testAppDatabase.reset();
  testPlanDrafter.reset();
  testNotifier.reset();
});
/** Quem simula a data não precisa lembrar de desfazer. */
afterEach(() => {
  vi.useRealTimers();
});
