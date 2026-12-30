import { create } from "zustand";
import { AppearanceStorage } from "../infra/appearance-storage";
import { paintSystemBars } from "../infra/system-bars";

/** Os temas do app. O primeiro é o padrão: acompanha o do celular. */
export const THEMES = [
  { value: "system", label: "Do celular" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
] as const;

export type Theme = (typeof THEMES)[number]["value"];

/** As paletas do tema escuro; as cores de cada uma estão em `tokens.css`. A primeira é a padrão. */
export const DARK_PALETTES = [
  { value: "carvao", label: "Carvão" },
  { value: "petroleo", label: "Petróleo" },
  { value: "nevoa", label: "Névoa" },
] as const;

export type DarkPalette = (typeof DARK_PALETTES)[number]["value"];

type AppearanceState = {
  theme: Theme;
  darkPalette: DarkPalette;
  /** Aplica o que está guardado no aparelho, ao abrir o app. */
  load: () => void;
  chooseTheme: (theme: Theme) => void;
  chooseDarkPalette: (palette: DarkPalette) => void;
};

const storage = new AppearanceStorage();

/** Sem `data-theme`, quem decide entre claro e escuro é o celular. */
function paintTheme(theme: Theme): void {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  paintSystemBars(theme);
}

function paintDarkPalette(palette: DarkPalette): void {
  document.documentElement.dataset.darkPalette = palette;
}

export const useAppearanceStore = create<AppearanceState>()((set) => ({
  theme: "system",
  darkPalette: "carvao",
  load() {
    const storedTheme = storage.readTheme();
    const theme = THEMES.find(({ value }) => value === storedTheme)?.value ?? "system";
    const storedPalette = storage.readDarkPalette();
    const darkPalette =
      DARK_PALETTES.find(({ value }) => value === storedPalette)?.value ?? "carvao";
    paintTheme(theme);
    paintDarkPalette(darkPalette);
    set({ theme, darkPalette });
  },
  chooseTheme(theme) {
    storage.writeTheme(theme);
    paintTheme(theme);
    set({ theme });
  },
  chooseDarkPalette(palette) {
    storage.writeDarkPalette(palette);
    paintDarkPalette(palette);
    set({ darkPalette: palette });
  },
}));
