import { GoogleForbiddenError } from "../infra/google/google-auth.ts";
import type { DriveFile, GoogleDriveApi } from "../infra/google/google-drive-api.ts";

type Stored = DriveFile & {
  rows: Array<ReadonlyArray<string | number | boolean>>;
  content: string | null;
};

/** O Drive na memória: só o que o Prumo criou. */
export class FakeGoogleDrive implements GoogleDriveApi {
  readonly files = new Map<string, Stored>();
  isAllowed = true;

  async allowsFiles(): Promise<boolean> {
    return this.isAllowed;
  }

  async listSpreadsheets(): Promise<DriveFile[]> {
    this.requireAccess();
    return [...this.files.values()].filter((file) => file.content === null);
  }

  async find(_refreshToken: string, fileId: string): Promise<DriveFile | null> {
    this.requireAccess();
    return this.files.get(fileId) ?? null;
  }

  async findMarked(_refreshToken: string, key: string, value: string): Promise<DriveFile | null> {
    this.requireAccess();
    return [...this.files.values()].find((file) => file.appProperties?.[key] === value) ?? null;
  }

  async createSpreadsheet(
    _refreshToken: string,
    name: string,
    marks: Record<string, string>,
  ): Promise<DriveFile> {
    return this.add(name, marks, null);
  }

  async createTextFile(
    _refreshToken: string,
    name: string,
    content: string,
    marks: Record<string, string>,
  ): Promise<DriveFile> {
    return this.add(name, marks, content);
  }

  async mark(_refreshToken: string, fileId: string, marks: Record<string, string>): Promise<void> {
    const file = this.require(fileId);
    file.appProperties = { ...file.appProperties, ...marks };
  }

  async header(_refreshToken: string, spreadsheetId: string): Promise<string[]> {
    return (this.require(spreadsheetId).rows[0] ?? []).map(String);
  }

  async values(_refreshToken: string, spreadsheetId: string) {
    return this.require(spreadsheetId).rows.map((row) => [...row]);
  }

  async appendRows(
    _refreshToken: string,
    spreadsheetId: string,
    rows: ReadonlyArray<ReadonlyArray<string | number | boolean>>,
  ): Promise<void> {
    this.require(spreadsheetId).rows.push(...rows);
  }

  async listTextFiles(): Promise<DriveFile[]> {
    this.requireAccess();
    return [...this.files.values()].filter((file) => file.content !== null && !file.trashed);
  }

  async content(_refreshToken: string, fileId: string): Promise<string> {
    return this.require(fileId).content ?? "";
  }

  async rename(_refreshToken: string, fileId: string, name: string): Promise<DriveFile> {
    return Object.assign(this.require(fileId), { name });
  }

  async write(_refreshToken: string, fileId: string, content: string): Promise<DriveFile> {
    return Object.assign(this.require(fileId), { content });
  }

  async trash(_refreshToken: string, fileId: string): Promise<void> {
    this.require(fileId).trashed = true;
  }

  async updateRow(
    _refreshToken: string,
    spreadsheetId: string,
    row: number,
    cells: ReadonlyArray<string | number | boolean | null>,
  ): Promise<void> {
    const before = this.require(spreadsheetId).rows[row - 1] ?? [];
    const length = Math.max(before.length, cells.length);
    this.require(spreadsheetId).rows[row - 1] = Array.from(
      { length },
      (_, index) => cells[index] ?? before[index] ?? "",
    );
  }

  async deleteRow(_refreshToken: string, spreadsheetId: string, row: number): Promise<void> {
    this.require(spreadsheetId).rows.splice(row - 1, 1);
  }

  private add(name: string, marks: Record<string, string>, content: string | null): Stored {
    this.requireAccess();
    const id = `arquivo-${this.files.size + 1}`;
    const webViewLink = `https://drive.test/${id}`;
    const file = { id, name, webViewLink, appProperties: marks, rows: [], content };
    this.files.set(id, file);
    return file;
  }

  private require(fileId: string): Stored {
    this.requireAccess();
    const file = this.files.get(fileId);
    if (file === undefined) throw new Error(`Arquivo ${fileId} não existe.`);
    return file;
  }

  private requireAccess(): void {
    if (!this.isAllowed) throw new GoogleForbiddenError("sem permissão");
  }
}
