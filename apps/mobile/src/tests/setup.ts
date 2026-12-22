/* Preparação de todos os testes: ninguém abre o banco do aparelho, a API nem o modelo do chat. */

import { afterEach, beforeEach, vi } from "vitest";
import { useAccessStore } from "@/stores/access.store";
import { initialChat, useChatStore } from "@/stores/chat.store";
import { testPlanDrafter } from "./chat-engine";
import { fakeApi } from "./fake-api";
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

/** A chave dos testes: quem testa a entrada no app a tira. */
const testAccessKey = "prumo_teste";

beforeEach(() => {
  vi.stubGlobal("fetch", fakeApi.fetch);
  fakeApi.reset();
  localStorage.clear();
  useAccessStore.setState({ accessKey: testAccessKey, wasRejected: false });
  useChatStore.setState(initialChat());
  testAppDatabase.reset();
  testPlanDrafter.reset();
});
/** Quem simula a data não precisa lembrar de desfazer. */
afterEach(() => {
  vi.useRealTimers();
});
