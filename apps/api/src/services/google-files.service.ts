import { createHash } from "node:crypto";
import type { SpreadsheetsResponse } from "@prumo/shared/schemas/connection.schema";
import type {
  GoogleFileActions,
  GoogleFileFailure,
  SheetCell,
  SheetRow,
  WrittenFile,
} from "trama-engine";
import { ValidationError } from "../helpers/application-error.ts";
import {
  type DriveFile,
  type GoogleDriveApi,
  GoogleForbiddenError,
} from "../infra/google/google-drive-api.ts";
import type { CalendarConnectionService } from "./calendar-connection.service.ts";

/** A marca do arquivo que um passo criou, e a do último passo que pôs linha numa planilha. */
const CREATED_BY = "prumoStep";
const LAST_ROW_BY = "prumoRow";

/** Curto o bastante para caber numa marca do Drive. */
const markOf = (stepId: string) => createHash("sha256").update(stepId).digest("hex").slice(0, 40);

const plainTitle = (title: string) => title.trim().toLocaleLowerCase("pt-BR");

const writtenOf = ({ name, webViewLink }: DriveFile): WrittenFile => ({ name, link: webViewLink });

/** As Planilhas e o Drive da pessoa, com a mesma conta conectada da Agenda. */
export class GoogleFilesService implements GoogleFileActions {
  private readonly connectionService: CalendarConnectionService;
  /** `null`: este lugar não tem as credenciais do Google. */
  private readonly drive: GoogleDriveApi | null;

  constructor(connectionService: CalendarConnectionService, drive: GoogleDriveApi | null) {
    this.connectionService = connectionService;
    this.drive = drive;
  }

  /** Se a conta conectada liberou os arquivos. */
  async allowsFiles(): Promise<boolean> {
    const used = await this.use((drive, token) => drive.allowsFiles(token));
    return typeof used === "string" ? false : used.result;
  }

  async listSpreadsheets(): Promise<SpreadsheetsResponse> {
    const used = await this.use((drive, token) => drive.listSpreadsheets(token));
    if (typeof used === "string") return { access: used, spreadsheets: [] };
    const spreadsheets = used.result.map(({ id, name }) => ({ id, name }));
    return { access: "ready", spreadsheets };
  }

  /** Cria pela tela, para já ter onde pôr as linhas. */
  async addSpreadsheet(name: string): Promise<{ id: string; name: string }> {
    const used = await this.use((drive, token) => drive.createSpreadsheet(token, name, {}));
    if (typeof used === "string") {
      throw new ValidationError(
        used === "not-allowed" ? "files-not-allowed" : "files-not-connected",
      );
    }
    return { id: used.result.id, name: used.result.name };
  }

  createSpreadsheet({ id, name, header }: Parameters<GoogleFileActions["createSpreadsheet"]>[0]) {
    const mark = markOf(id);
    return this.write(async (drive, token) => {
      const file =
        (await drive.findMarked(token, CREATED_BY, mark)) ??
        (await drive.createSpreadsheet(token, name, { [CREATED_BY]: mark }));
      if (header.length > 0) await this.appendOnce(drive, token, file, [header], mark);
      return file;
    });
  }

  addRow({ id, spreadsheetId, cells }: Parameters<GoogleFileActions["addRow"]>[0]) {
    return this.write(async (drive, token) => {
      const file = await drive.find(token, spreadsheetId);
      if (file === null) return null;
      await this.appendOnce(drive, token, file, [cells], markOf(id));
      return file;
    });
  }

  async addRows({ id, spreadsheetId, rows }: Parameters<GoogleFileActions["addRows"]>[0]) {
    let missing: string | null = null;
    const written = await this.write(async (drive, token) => {
      const file = await drive.find(token, spreadsheetId);
      if (file === null) return null;
      const mark = markOf(id);
      // Antes dos títulos: repetir o passo não pode ler o que ele mesmo escreveu e falhar.
      if (file.appProperties?.[LAST_ROW_BY] === mark) return file;
      const laid = await this.layOut(drive, token, file.id, rows);
      if ("missingColumn" in laid) missing = laid.missingColumn;
      else await this.appendOnce(drive, token, file, laid.values, mark);
      return file;
    });
    return missing === null ? written : { missingColumn: missing };
  }

  createTextFile({ id, name, content }: Parameters<GoogleFileActions["createTextFile"]>[0]) {
    const mark = markOf(id);
    return this.write(
      async (drive, token) =>
        (await drive.findMarked(token, CREATED_BY, mark)) ??
        (await drive.createTextFile(token, name, content, { [CREATED_BY]: mark })),
    );
  }

  private async appendOnce(
    drive: GoogleDriveApi,
    token: string,
    file: DriveFile,
    rows: SheetCell[][],
    mark: string,
  ): Promise<void> {
    if (file.appProperties?.[LAST_ROW_BY] === mark) return;
    await drive.appendRows(token, file.id, rows);
    // A linha já entrou: falhar ao marcar não pode fazer o passo ser repetido.
    await drive.mark(token, file.id, { [LAST_ROW_BY]: mark }).catch(console.error);
  }

  /**
   * Põe cada valor na coluna de mesmo título, sem olhar maiúsculas. Numa planilha sem títulos, os
   * nomes da lista viram a primeira linha. As linhas em ordem vão como estão.
   */
  private async layOut(
    drive: GoogleDriveApi,
    token: string,
    spreadsheetId: string,
    rows: SheetRow[],
  ): Promise<{ values: SheetCell[][] } | { missingColumn: string }> {
    const named = rows.filter((row): row is Record<string, SheetCell> => !Array.isArray(row));
    if (named.length === 0) return { values: rows as SheetCell[][] };
    const names = [...new Set(named.flatMap(Object.keys))];
    const header = await drive.header(token, spreadsheetId);
    const titles = header.length > 0 ? header : names;
    const columns = titles.map(plainTitle);
    const missing = names.find((name) => !columns.includes(plainTitle(name)));
    if (missing !== undefined) return { missingColumn: missing };
    const values = named.map((row) => {
      const byTitle = new Map(
        Object.entries(row).map(([name, cell]) => [plainTitle(name), cell] as const),
      );
      return columns.map((column) => byTitle.get(column) ?? "");
    });
    return { values: header.length > 0 ? values : [titles, ...values] };
  }

  /** `work` devolve `null` se a planilha não existe mais. */
  private async write(
    work: (drive: GoogleDriveApi, token: string) => Promise<DriveFile | null>,
  ): Promise<WrittenFile | GoogleFileFailure> {
    const used = await this.use(work);
    if (used === "not-allowed") return used;
    if (used === "disconnected") return "not-connected";
    return used.result === null ? "spreadsheet-not-found" : writtenOf(used.result);
  }

  private async use<Result>(
    work: (drive: GoogleDriveApi, token: string) => Promise<Result>,
  ): Promise<{ result: Result } | "disconnected" | "not-allowed"> {
    const { drive } = this;
    if (drive === null) return "disconnected";
    try {
      const used = await this.connectionService.use((_, token) => work(drive, token));
      return used ?? "disconnected";
    } catch (error) {
      if (error instanceof GoogleForbiddenError) return "not-allowed";
      throw error;
    }
  }
}
