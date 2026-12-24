/* Porta: criar planilhas e arquivos no Google Drive da pessoa, e pôr linhas neles. */

export type GoogleFileFailure = "spreadsheet-not-found" | "not-allowed" | "not-connected";

export type WrittenFile = { name: string; link: string };

/** Sempre o mesmo para o mesmo passo: repetir não escreve de novo. */
type FileWrite = { id: string };

/** Uma célula: o número segue número; o resto é texto, nunca fórmula. */
export type SheetCell = string | number;

export type GoogleFileActions = {
  createSpreadsheet(
    spreadsheet: FileWrite & { name: string; header: SheetCell[] },
  ): Promise<WrittenFile | GoogleFileFailure>;
  addRow(
    row: FileWrite & { spreadsheetId: string; cells: SheetCell[] },
  ): Promise<WrittenFile | GoogleFileFailure>;
  createTextFile(
    file: FileWrite & { name: string; content: string },
  ): Promise<WrittenFile | GoogleFileFailure>;
};
