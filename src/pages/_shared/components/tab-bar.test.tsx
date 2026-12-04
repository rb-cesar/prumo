import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { TabBar } from "./tab-bar";

afterEach(cleanup);

function renderTabBar(path = "/") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <TabBar />
    </MemoryRouter>,
  );
  return screen.getByRole("button", { name: "Mais" });
}

describe("barra de baixo: Mais (chat.md, BR-C12)", () => {
  it("deixa o Chat na barra, a um toque, e guarda Histórico e Metas no Mais", () => {
    const more = renderTabBar();
    const isInsideMore = (name: string) =>
      screen.getByRole("link", { name, hidden: true }).closest(".more") !== null;

    expect(isInsideMore("Chat")).toBe(false);
    expect(isInsideMore("Histórico")).toBe(true);
    expect(isInsideMore("Metas")).toBe(true);
    expect(more.getAttribute("aria-expanded")).toBe("false");
  });

  it.each(["/history", "/goals"])("marca o Mais como atual em %s, que fica dentro dele", (path) => {
    expect(renderTabBar(path).getAttribute("data-current")).toBe("true");
  });

  it("abre ao tocar, e fecha ao tocar de novo", () => {
    const more = renderTabBar();

    fireEvent.click(more);

    expect(more.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(more);

    expect(more.getAttribute("aria-expanded")).toBe("false");
  });

  it("fecha ao tocar fora", () => {
    const more = renderTabBar();
    fireEvent.click(more);

    fireEvent.click(screen.getByRole("button", { name: "Fechar o Mais" }));

    expect(more.getAttribute("aria-expanded")).toBe("false");
  });

  it("fecha ao trocar de tela", () => {
    fireEvent.click(renderTabBar());

    fireEvent.click(screen.getByRole("link", { name: "Metas" }));

    const more = screen.getByRole("button", { name: "Mais" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
  });
});
