const THEME_KEY = "theme";
const DARK_PALETTE_KEY = "dark-palette";

/**
 * Guarda no aparelho o tema e a paleta do escuro. São só preferências: se o armazenamento falhar, o app
 * fica com o padrão.
 */
export class AppearanceStorage {
  readTheme(): string | null {
    return read(THEME_KEY);
  }

  writeTheme(theme: string): void {
    write(THEME_KEY, theme);
  }

  readDarkPalette(): string | null {
    return read(DARK_PALETTE_KEY);
  }

  writeDarkPalette(palette: string): void {
    write(DARK_PALETTE_KEY, palette);
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    console.error(error);
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.error(error);
  }
}
