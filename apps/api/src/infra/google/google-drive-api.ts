/*
 * O que o Prumo pede ao Drive e às Planilhas do Google. Com a permissão `drive.file`, só alcança os
 * arquivos que ele mesmo criou.
 */

import {
  type FetchFn,
  FILES_SCOPE,
  GoogleAccessRevokedError,
  GoogleAuth,
  type GoogleSettings,
  TIMEOUT_IN_MS,
} from "./google-auth.ts";

type SheetCell = string | number | boolean;

export type DriveFile = {
  id: string;
  name: string;
  webViewLink: string;
  trashed?: boolean;
  /** Marcas que só o Prumo lê. */
  appProperties?: Record<string, string>;
};

/** Falta a permissão de arquivos, ou a API não está ativada no Google Cloud. */
export class GoogleForbiddenError extends Error {}

export type GoogleDriveApi = {
  allowsFiles(refreshToken: string): Promise<boolean>;
  /** As planilhas que o Prumo criou, a mexida por último primeiro. */
  listSpreadsheets(refreshToken: string): Promise<DriveFile[]>;
  /** `null` se não existe mais. */
  find(refreshToken: string, fileId: string): Promise<DriveFile | null>;
  findMarked(refreshToken: string, key: string, value: string): Promise<DriveFile | null>;
  createSpreadsheet(
    refreshToken: string,
    name: string,
    marks: Record<string, string>,
  ): Promise<DriveFile>;
  createTextFile(
    refreshToken: string,
    name: string,
    content: string,
    marks: Record<string, string>,
  ): Promise<DriveFile>;
  mark(refreshToken: string, fileId: string, marks: Record<string, string>): Promise<void>;
  /** Os arquivos de texto que o Prumo criou, o mexido por último primeiro. */
  listTextFiles(refreshToken: string): Promise<DriveFile[]>;
  content(refreshToken: string, fileId: string): Promise<string>;
  rename(refreshToken: string, fileId: string, name: string): Promise<DriveFile>;
  write(refreshToken: string, fileId: string, content: string): Promise<DriveFile>;
  /** Vai para a lixeira, de onde dá para tirar. */
  trash(refreshToken: string, fileId: string): Promise<void>;
  /** Na primeira aba, a partir da coluna A; célula `null` fica como está. */
  updateRow(
    refreshToken: string,
    spreadsheetId: string,
    row: number,
    cells: ReadonlyArray<SheetCell | null>,
  ): Promise<void>;
  deleteRow(refreshToken: string, spreadsheetId: string, row: number): Promise<void>;
  /** Os títulos: a primeira linha da primeira aba; vazia se não há. */
  header(refreshToken: string, spreadsheetId: string): Promise<string[]>;
  /** Tudo o que há na primeira aba; número e sim/não vêm como são, data vem como se lê. */
  values(refreshToken: string, spreadsheetId: string): Promise<SheetCell[][]>;
  /**
   * Na primeira aba, depois da última linha, num pedido só. Os valores entram como estão: nada vira
   * fórmula.
   */
  appendRows(
    refreshToken: string,
    spreadsheetId: string,
    rows: ReadonlyArray<ReadonlyArray<SheetCell>>,
  ): Promise<void>;
};

const FILES_URL = "https://www.googleapis.com/drive/v3/files";
const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";
const SHEETS_URL = "https://sheets.googleapis.com/v4/spreadsheets";
const SPREADSHEET_TYPE = "application/vnd.google-apps.spreadsheet";
const FIELDS = "id,name,webViewLink,trashed,appProperties";

type Request = { method?: string; type?: string; body?: string };

export class HttpGoogleDriveApi implements GoogleDriveApi {
  private readonly auth: GoogleAuth;
  private readonly fetchFn: FetchFn;

  constructor(settings: GoogleSettings, fetchFn: FetchFn = (url, init) => fetch(url, init)) {
    this.auth = new GoogleAuth(settings, fetchFn);
    this.fetchFn = fetchFn;
  }

  async allowsFiles(refreshToken: string): Promise<boolean> {
    return (await this.auth.scopes(refreshToken)).includes(FILES_SCOPE);
  }

  listSpreadsheets(refreshToken: string): Promise<DriveFile[]> {
    return this.search(refreshToken, `mimeType = '${SPREADSHEET_TYPE}'`);
  }

  async find(refreshToken: string, fileId: string): Promise<DriveFile | null> {
    const url = `${FILES_URL}/${encodeURIComponent(fileId)}?fields=${FIELDS}`;
    const response = await this.send(refreshToken, url);
    if (response.status === 404) return null;
    const file = await this.bodyOf<DriveFile>(response);
    return file.trashed ? null : file;
  }

  async findMarked(refreshToken: string, key: string, value: string): Promise<DriveFile | null> {
    const query = `appProperties has { key='${key}' and value='${value}' }`;
    return (await this.search(refreshToken, query))[0] ?? null;
  }

  async createSpreadsheet(
    refreshToken: string,
    name: string,
    marks: Record<string, string>,
  ): Promise<DriveFile> {
    const file = { name, mimeType: SPREADSHEET_TYPE, appProperties: marks };
    const response = await this.send(refreshToken, `${FILES_URL}?fields=${FIELDS}`, {
      method: "POST",
      body: JSON.stringify(file),
    });
    return this.bodyOf<DriveFile>(response);
  }

  async createTextFile(
    refreshToken: string,
    name: string,
    content: string,
    marks: Record<string, string>,
  ): Promise<DriveFile> {
    const boundary = `prumo-${crypto.randomUUID()}`;
    const part = (type: string, body: string) =>
      `--${boundary}\r\nContent-Type: ${type}; charset=UTF-8\r\n\r\n${body}\r\n`;
    const url = `${UPLOAD_URL}?uploadType=multipart&fields=${FIELDS}`;
    const response = await this.send(refreshToken, url, {
      method: "POST",
      type: `multipart/related; boundary=${boundary}`,
      body: `${part("application/json", JSON.stringify({ name, appProperties: marks }))}${part("text/plain", content)}--${boundary}--`,
    });
    return this.bodyOf<DriveFile>(response);
  }

  async mark(refreshToken: string, fileId: string, marks: Record<string, string>): Promise<void> {
    const url = `${FILES_URL}/${encodeURIComponent(fileId)}`;
    const request = { method: "PATCH", body: JSON.stringify({ appProperties: marks }) };
    await this.bodyOf(await this.send(refreshToken, url, request));
  }

  async header(refreshToken: string, spreadsheetId: string): Promise<string[]> {
    const url = `${SHEETS_URL}/${encodeURIComponent(spreadsheetId)}/values/1:1`;
    const body = await this.bodyOf<{ values?: unknown[][] }>(await this.send(refreshToken, url));
    return (body.values?.[0] ?? []).map(String);
  }

  async values(refreshToken: string, spreadsheetId: string): Promise<SheetCell[][]> {
    const options = "valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING";
    const url = `${SHEETS_URL}/${encodeURIComponent(spreadsheetId)}/values/A:ZZ?${options}`;
    const body = await this.bodyOf<{ values?: SheetCell[][] }>(await this.send(refreshToken, url));
    return body.values ?? [];
  }

  async appendRows(
    refreshToken: string,
    spreadsheetId: string,
    rows: ReadonlyArray<ReadonlyArray<SheetCell>>,
  ): Promise<void> {
    const url = `${SHEETS_URL}/${encodeURIComponent(spreadsheetId)}/values/A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
    const request = { method: "POST", body: JSON.stringify({ values: rows }) };
    await this.bodyOf(await this.send(refreshToken, url, request));
  }

  listTextFiles(refreshToken: string): Promise<DriveFile[]> {
    return this.search(refreshToken, "mimeType = 'text/plain'");
  }

  async content(refreshToken: string, fileId: string): Promise<string> {
    const url = `${FILES_URL}/${encodeURIComponent(fileId)}?alt=media`;
    const response = await this.send(refreshToken, url);
    if (!response.ok) await this.bodyOf(response);
    return response.text();
  }

  async rename(refreshToken: string, fileId: string, name: string): Promise<DriveFile> {
    const url = `${FILES_URL}/${encodeURIComponent(fileId)}?fields=${FIELDS}`;
    const request = { method: "PATCH", body: JSON.stringify({ name }) };
    return this.bodyOf<DriveFile>(await this.send(refreshToken, url, request));
  }

  async write(refreshToken: string, fileId: string, content: string): Promise<DriveFile> {
    const url = `${UPLOAD_URL}/${encodeURIComponent(fileId)}?uploadType=media&fields=${FIELDS}`;
    const request = { method: "PATCH", type: "text/plain; charset=UTF-8", body: content };
    return this.bodyOf<DriveFile>(await this.send(refreshToken, url, request));
  }

  async trash(refreshToken: string, fileId: string): Promise<void> {
    const url = `${FILES_URL}/${encodeURIComponent(fileId)}`;
    const request = { method: "PATCH", body: JSON.stringify({ trashed: true }) };
    await this.bodyOf(await this.send(refreshToken, url, request));
  }

  async updateRow(
    refreshToken: string,
    spreadsheetId: string,
    row: number,
    cells: ReadonlyArray<SheetCell | null>,
  ): Promise<void> {
    const url = `${SHEETS_URL}/${encodeURIComponent(spreadsheetId)}/values/A${row}?valueInputOption=RAW`;
    const request = { method: "PUT", body: JSON.stringify({ values: [cells] }) };
    await this.bodyOf(await this.send(refreshToken, url, request));
  }

  async deleteRow(refreshToken: string, spreadsheetId: string, row: number): Promise<void> {
    const base = `${SHEETS_URL}/${encodeURIComponent(spreadsheetId)}`;
    const { sheets } = await this.bodyOf<{ sheets?: { properties: { sheetId: number } }[] }>(
      await this.send(refreshToken, `${base}?fields=sheets.properties.sheetId`),
    );
    const sheetId = sheets?.[0]?.properties.sheetId ?? 0;
    const range = { sheetId, dimension: "ROWS", startIndex: row - 1, endIndex: row };
    const body = JSON.stringify({ requests: [{ deleteDimension: { range } }] });
    const request = { method: "POST", body };
    await this.bodyOf(await this.send(refreshToken, `${base}:batchUpdate`, request));
  }

  private async search(refreshToken: string, query: string): Promise<DriveFile[]> {
    const parameters = new URLSearchParams({
      q: `${query} and trashed = false`,
      orderBy: "modifiedTime desc",
      pageSize: "100",
      fields: `files(${FIELDS})`,
    });
    const response = await this.send(refreshToken, `${FILES_URL}?${parameters}`);
    return (await this.bodyOf<{ files?: DriveFile[] }>(response)).files ?? [];
  }

  private async bodyOf<Body>(response: Response): Promise<Body> {
    if (response.status === 401) throw new GoogleAccessRevokedError("acesso recusado");
    if (response.status === 403) throw new GoogleForbiddenError("sem permissão");
    if (!response.ok) throw new Error(`O Google respondeu ${response.status}.`);
    return (await response.json()) as Body;
  }

  private async send(
    refreshToken: string,
    url: string,
    { method = "GET", type = "application/json", body }: Request = {},
  ): Promise<Response> {
    const token = await this.auth.accessToken(refreshToken);
    return this.fetchFn(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": type },
      ...(body === undefined ? {} : { body }),
      signal: AbortSignal.timeout(TIMEOUT_IN_MS),
    });
  }
}
