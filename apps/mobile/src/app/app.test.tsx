import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useAccessStore } from "@/stores/access.store";
import { fakeApi } from "@/tests/fake-api";
import { renderWithQuery } from "@/tests/render-with-query";
import { App } from "./app";

afterEach(cleanup);

const newKey = "prumo_nova";

/** Abre o app sem chave, cola uma e toca em Entrar. */
async function enterWith(typedKey: string) {
  useAccessStore.setState({ accessKey: null });
  renderWithQuery(<App />);
  fireEvent.change(screen.getByLabelText("Chave de acesso"), { target: { value: typedKey } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
}

describe("App", () => {
  it("com a chave, abre na tela Hoje", () => {
    renderWithQuery(<App />);

    expect(screen.getByRole("heading", { name: "Hoje" })).not.toBeNull();
  });

  it("sem chave, pede uma; a que vale é conferida, guardada e abre o app", async () => {
    await enterWith(`  ${newKey} `);

    expect(await screen.findByRole("heading", { name: "Hoje" })).not.toBeNull();
    expect(fakeApi.requestsTo("GET /access")).toMatchObject([
      { authorization: `Bearer ${newKey}` },
    ]);
    useAccessStore.setState({ accessKey: null });
    await useAccessStore.getState().load();
    expect(useAccessStore.getState().accessKey).toBe(newKey);
  });

  it("Enter no campo também entra", async () => {
    useAccessStore.setState({ accessKey: null });
    renderWithQuery(<App />);
    const field = screen.getByLabelText("Chave de acesso");
    fireEvent.change(field, { target: { value: newKey } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(await screen.findByRole("heading", { name: "Hoje" })).not.toBeNull();
  });

  it("uma chave que não vale fica na tela de acesso, com o aviso", async () => {
    fakeApi.refuse("GET /access", 401, "invalid-access-key");
    await enterWith(newKey);

    expect((await screen.findByRole("alert")).textContent).toContain("Essa chave não vale");
    expect(useAccessStore.getState().accessKey).toBeNull();
  });

  it("um texto que nem parece chave é recusado sem chamar a API", async () => {
    await enterWith("qualquer coisa");

    expect((await screen.findByRole("alert")).textContent).toContain("Essa chave não vale");
    expect(fakeApi.requestsTo("GET /access")).toEqual([]);
  });

  it("sem internet, diz que o problema é a conexão, não a chave", async () => {
    fakeApi.goOffline();
    await enterWith(newKey);

    expect((await screen.findByRole("alert")).textContent).toContain("Confira a internet");
  });

  it("se a chave em uso é cancelada, volta a pedir uma", async () => {
    fakeApi.refuse("GET /tasks", 401, "invalid-access-key");
    renderWithQuery(<App />);

    expect((await screen.findByRole("alert")).textContent).toContain("não vale mais");
    expect(screen.getByLabelText("Chave de acesso")).not.toBeNull();
  });
});
