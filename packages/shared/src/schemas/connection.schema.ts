import { z } from "zod";

/**
 * `unavailable`: a API ainda não tem as credenciais do Google. `expired`: o Google recusou o acesso e
 * é preciso conectar de novo.
 */
export const calendarStatusSchema = z.enum(["unavailable", "disconnected", "connected", "expired"]);
export type CalendarStatus = z.output<typeof calendarStatusSchema>;

export type CalendarConnectionResponse = { status: CalendarStatus };
export type CalendarsResponse = { calendars: { id: string; name: string }[] };
export type CalendarAuthorizationResponse = { url: string };
export type ConnectionRefusal = "calendar-unavailable";

/** `expired`: o GitHub recusou a chave e é preciso conectar de novo. */
export const gitHubStatusSchema = z.enum(["disconnected", "connected", "expired"]);
export type GitHubStatus = z.output<typeof gitHubStatusSchema>;

/** A chave de acesso que a pessoa cria no GitHub. */
export const gitHubTokenSchema = z.object({
  token: z.string().trim().min(1, "github-token-required").max(255, "github-token-refused"),
});

export type GitHubConnectionResponse = { status: GitHubStatus };
export type GitHubRepositoriesResponse = { repositories: string[] };
export type GitHubRefusal = "github-token-required" | "github-token-refused";

/** As planilhas que o Prumo criou; `access` diz por que a lista pode estar vazia. */
export type SpreadsheetsResponse = {
  access: "ready" | "disconnected" | "not-allowed";
  spreadsheets: { id: string; name: string }[];
};

export const newSpreadsheetSchema = z.object({ name: z.string().trim().min(1).max(100) });

export type FilesRefusal = "files-not-connected" | "files-not-allowed";

/** As primeiras linhas de uma planilha, pelos títulos: o exemplo do Trigger no editor. */
export type SheetRowsResponse = { rows: Record<string, string | number | boolean>[] };
