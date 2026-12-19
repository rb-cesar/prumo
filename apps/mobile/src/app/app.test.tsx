import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithQuery } from "@/tests/render-with-query";
import { App } from "./app";

afterEach(cleanup);

describe("App", () => {
  it("abre na tela Hoje", () => {
    renderWithQuery(<App />);

    expect(screen.getByRole("heading", { name: "Hoje" })).not.toBeNull();
  });
});
