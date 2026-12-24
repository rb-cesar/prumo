const STORAGE_KEY = "dark-palette";

/**
 * Guarda no aparelho a paleta do tema escuro. É só uma preferência: se o armazenamento falhar, o app
 * fica com a paleta padrão.
 */
export class DarkPaletteStorage {
  read(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      console.error(error);
      return null;
    }
  }

  write(palette: string): void {
    try {
      localStorage.setItem(STORAGE_KEY, palette);
    } catch (error) {
      console.error(error);
    }
  }
}
