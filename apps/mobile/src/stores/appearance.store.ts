import { create } from "zustand";
import { DarkPaletteStorage } from "../infra/dark-palette-storage";

/** As paletas do tema escuro; as cores de cada uma estão em `tokens.css`. A primeira é a padrão. */
export const DARK_PALETTES = [
  { value: "carvao", label: "Carvão" },
  { value: "petroleo", label: "Petróleo" },
  { value: "nevoa", label: "Névoa" },
] as const;

export type DarkPalette = (typeof DARK_PALETTES)[number]["value"];

type AppearanceState = {
  darkPalette: DarkPalette;
  /** Aplica a paleta guardada no aparelho, ao abrir o app. */
  load: () => void;
  chooseDarkPalette: (palette: DarkPalette) => void;
};

const storage = new DarkPaletteStorage();

function paint(palette: DarkPalette): void {
  document.documentElement.dataset.darkPalette = palette;
}

export const useAppearanceStore = create<AppearanceState>()((set) => ({
  darkPalette: "carvao",
  load() {
    const stored = storage.read();
    const palette = DARK_PALETTES.find(({ value }) => value === stored)?.value ?? "carvao";
    paint(palette);
    set({ darkPalette: palette });
  },
  chooseDarkPalette(palette) {
    storage.write(palette);
    paint(palette);
    set({ darkPalette: palette });
  },
}));
