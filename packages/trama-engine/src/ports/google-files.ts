/* Porta: criar planilhas e arquivos no Google Drive da pessoa, e pôr linhas neles. */

export type GoogleFileFailure = "spreadsheet-not-found" | "not-allowed" | "not-connected";

export type WrittenFile = { name: string; link: string };

/** Sempre o mesmo para o mesmo passo: repetir não escreve de novo. */
type FileWrite = { id: string };

/** Uma célula: número e sim/não seguem como são; o resto é texto, nunca fórmula. */
export type SheetCell = string | number | boolean;

/** Uma linha: em ordem, ou pelo título das colunas da planilha. */
export type SheetRow = SheetCell[] | Record<string, SheetCell>;

export type GoogleFileActions = {
  createSpreadsheet(
    spreadsheet: FileWrite & { name: string; header: SheetCell[] },
  ): Promise<WrittenFile | GoogleFileFailure>;
  addRow(
    row: FileWrite & { spreadsheetId: string; cells: SheetCell[] },
  ): Promise<WrittenFile | GoogleFileFailure>;
  /** Várias linhas de uma vez: entram todas ou nenhuma. */
  addRows(
    rows: FileWrite & { spreadsheetId: string; rows: SheetRow[] },
  ): Promise<WrittenFile | GoogleFileFailure | { missingColumn: string }>;
  /** As linhas da primeira aba, cada uma pelos títulos da primeira linha. */
  readRows(
    spreadsheetId: string,
  ): Promise<
    { rows: Record<string, SheetCell>[] } | { tooMany: number; limit: number } | GoogleFileFailure
  >;
  createTextFile(
    file: FileWrite & { name: string; content: string },
  ): Promise<WrittenFile | GoogleFileFailure>;
};
