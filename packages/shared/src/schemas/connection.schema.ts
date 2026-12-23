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
