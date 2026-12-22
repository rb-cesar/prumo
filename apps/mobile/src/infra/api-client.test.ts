import { describe, expect, it } from "vitest";
import { useAccessStore } from "@/stores/access.store";
import { fakeApi } from "@/tests/fake-api";
import { apiClient, checkAccessKey, wakeApi } from "./api-client";

const getTasks = () => apiClient.tasks.$get();

describe("apiClient", () => {
  it("leva a chave de acesso em todo pedido", async () => {
    await getTasks();

    expect(fakeApi.requests).toMatchObject([
      { endpoint: "GET /tasks", authorization: "Bearer prumo_teste" },
    ]);
  });

  it.each([
    [422, "ValidationError"],
    [404, "NotFoundError"],
  ])("a recusa %s vira %s, com o motivo da API", async (status, name) => {
    fakeApi.refuse("GET /tasks", status, "some-reason");

    await expect(getTasks()).rejects.toMatchObject({ name, reason: "some-reason" });
  });

  it("sem internet ou com a API em falha, avisa que ela não respondeu", async () => {
    fakeApi.answer("GET /tasks", 503);
    await expect(getTasks()).rejects.toMatchObject({ reason: "api-unavailable" });

    fakeApi.goOffline();
    await expect(getTasks()).rejects.toMatchObject({ reason: "api-unavailable" });
    expect(useAccessStore.getState().accessKey).not.toBeNull();
  });

  it("conferir uma chave nova não derruba a que está em uso", async () => {
    fakeApi.refuse("GET /access", 401, "invalid-access-key");

    await expect(checkAccessKey("prumo_outra")).rejects.toMatchObject({
      reason: "invalid-access-key",
    });
    expect(useAccessStore.getState()).toMatchObject({
      accessKey: "prumo_teste",
      wasRejected: false,
    });
  });

  it("acordar a API não falha quando ela não responde", async () => {
    fakeApi.goOffline();
    wakeApi();
    await Promise.resolve();

    expect(fakeApi.requestsTo("GET /health")).toHaveLength(1);
  });
});
