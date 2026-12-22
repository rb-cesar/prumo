import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { TabBar } from "./tab-bar";

afterEach(cleanup);

describe("barra de baixo", () => {
  it("tem as quatro abas, com o chat no meio", () => {
    render(
      <MemoryRouter>
        <TabBar />
      </MemoryRouter>,
    );

    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));

    expect(hrefs).toEqual(["/", "/tasks", "/chat", "/flows", "/money"]);
  });
});
