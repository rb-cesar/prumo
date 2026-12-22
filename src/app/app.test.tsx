import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { openAppAt } from "@/tests/open-app";
import { renderWithQuery } from "@/tests/render-with-query";
import { App } from "./app";

afterEach(cleanup);

describe("App", () => {
  it("abre na tela Hoje", () => {
    renderWithQuery(<App />);

    expect(screen.getByRole("heading", { name: "Hoje" })).not.toBeNull();
  });

  it.each(["Tarefas", "Fluxos", "Finanças"])("a aba %s abre a tela dela", (name) => {
    openAppAt("/");

    fireEvent.click(screen.getByRole("link", { name }));

    expect(screen.getByRole("heading", { name })).not.toBeNull();
    expect(screen.getByRole("link", { name }).getAttribute("aria-current")).toBe("page");
  });

  it("o botão do meio abre o chat, sem a barra de abas", () => {
    openAppAt("/");

    fireEvent.click(screen.getByRole("link", { name: "Escrever para o Prumo" }));

    expect(screen.getByRole("heading", { name: "Chat" })).not.toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("um endereço que não existe mais, como o das metas, abre Hoje", () => {
    openAppAt("/goals");

    expect(screen.getByRole("heading", { name: "Hoje" })).not.toBeNull();
  });
});
