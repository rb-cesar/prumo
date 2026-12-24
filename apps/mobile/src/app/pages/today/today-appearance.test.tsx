import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useAppearanceStore } from "@/stores/appearance.store";
import { openAppAt } from "@/tests/open-app";

describe("aparência", () => {
  afterEach(cleanup);

  it("troca a paleta do tema escuro e a guarda no aparelho", async () => {
    openAppAt("/");
    fireEvent.click(screen.getByRole("button", { name: "Aparência" }));

    fireEvent.click(screen.getByRole("button", { name: "Petróleo" }));

    expect(document.documentElement.dataset.darkPalette).toBe("petroleo");
    useAppearanceStore.setState({ darkPalette: "carvao" });
    useAppearanceStore.getState().load();
    expect(useAppearanceStore.getState().darkPalette).toBe("petroleo");
  });

  it("fixa o tema claro ou escuro, guarda a escolha e volta a seguir o celular", async () => {
    openAppAt("/");
    fireEvent.click(screen.getByRole("button", { name: "Aparência" }));

    fireEvent.click(screen.getByRole("button", { name: "Claro" }));

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.queryByRole("button", { name: "Petróleo" })).toBeNull();
    useAppearanceStore.setState({ theme: "system" });
    useAppearanceStore.getState().load();
    expect(useAppearanceStore.getState().theme).toBe("light");

    fireEvent.click(screen.getByRole("button", { name: "Do celular" }));

    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
});
