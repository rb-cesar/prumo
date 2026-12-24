import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useAppearanceStore } from "@/stores/appearance.store";
import { openAppAt } from "@/tests/open-app";

describe("aparência", () => {
  it("troca a paleta do tema escuro e a guarda no aparelho", async () => {
    openAppAt("/");
    fireEvent.click(screen.getByRole("button", { name: "Aparência" }));

    fireEvent.click(screen.getByRole("button", { name: "Petróleo" }));

    expect(document.documentElement.dataset.darkPalette).toBe("petroleo");
    useAppearanceStore.setState({ darkPalette: "carvao" });
    useAppearanceStore.getState().load();
    expect(useAppearanceStore.getState().darkPalette).toBe("petroleo");
  });
});
