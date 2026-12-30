/*
 * O que o Prumo pede à Agenda do Google, em HTTP puro: entra com a conta da pessoa e lê e escreve nas
 * agendas dela.
 */

import type { GoogleService } from "@prumo/shared/schemas/connection.schema";
import {
  type FetchFn,
  GoogleAccessRevokedError,
  GoogleAuth,
  type GoogleSettings,
  TIMEOUT_IN_MS,
} from "./google-auth.ts";

export { type FetchFn, GoogleAccessRevokedError, type GoogleSettings };

type EventMoment = { date?: string; dateTime?: string; timeZone?: string };

/** Ao escrever, `null` apaga o que o evento tinha: é como se troca hora marcada por dia inteiro. */
type WrittenMoment = {
  date?: string | null;
  dateTime?: string | null;
  timeZone?: string | undefined;
};

export type GoogleEvent = {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  description?: string;
  created?: string;
  updated?: string;
  recurringEventId?: string;
  start?: EventMoment;
  end?: EventMoment;
  reminders?: { useDefault: boolean; overrides?: { method: "popup"; minutes: number }[] };
  extendedProperties?: { private?: Record<string, string> };
};

export type GoogleEventChanges = Pick<
  GoogleEvent,
  "summary" | "description" | "location" | "reminders" | "extendedProperties"
> & { start?: WrittenMoment; end?: WrittenMoment };

/** Um evento novo, com o id escolhido por quem cria. */
export type NewGoogleEvent = GoogleEventChanges & { id: string };

export type GoogleCalendar = { id: string; name: string };

export type EventPage = { events: GoogleEvent[]; syncToken: string | null };

export type GoogleCalendarApi = {
  authorizationUrl(redirectUri: string, state: string, service?: GoogleService): string;
  /** As permissões que a pessoa já deu. */
  scopes(refreshToken: string): Promise<string[]>;
  /** Troca o código da autorização pelo acesso duradouro. */
  redeem(code: string, redirectUri: string): Promise<string>;
  /** As agendas em que a pessoa pode escrever, a principal primeiro. */
  listCalendars(refreshToken: string): Promise<GoogleCalendar[]>;
  /** Sem `syncToken`, traz o que vem de `from` em diante; `null` se o token venceu. */
  listChanges(
    refreshToken: string,
    calendarId: string,
    cursor: EventCursor,
  ): Promise<EventPage | null>;
  /** As ocorrências que começam entre os dois momentos. */
  listBetween(
    refreshToken: string,
    calendarId: string,
    from: Date,
    to: Date,
  ): Promise<GoogleEvent[]>;
  find(refreshToken: string, calendarId: string, eventId: string): Promise<GoogleEvent | null>;
  /** Apagar o que já não existe não é erro. */
  remove(refreshToken: string, calendarId: string, eventId: string): Promise<void>;
  /** `null` se já existe um evento com este id. */
  insert(
    refreshToken: string,
    calendarId: string,
    event: NewGoogleEvent,
  ): Promise<GoogleEvent | null>;
  patch(
    refreshToken: string,
    calendarId: string,
    eventId: string,
    changes: GoogleEventChanges,
  ): Promise<GoogleEvent | null>;
};

/** Desde o token da última leitura, só o futuro, ou o que foi mexido (e apagado) desde um momento. */
export type EventCursor = { syncToken: string } | { from: Date } | { updatedSince: Date };

function parametersOf(cursor: EventCursor): Record<string, string> {
  if ("syncToken" in cursor) return { syncToken: cursor.syncToken };
  if ("from" in cursor) return { timeMin: cursor.from.toISOString() };
  return { updatedMin: cursor.updatedSince.toISOString(), showDeleted: "true" };
}

const API_URL = "https://www.googleapis.com/calendar/v3";

const eventsPath = (calendarId: string) => `/calendars/${encodeURIComponent(calendarId)}/events`;

type CalendarListResponse = {
  items?: { id: string; summary?: string; summaryOverride?: string; primary?: boolean }[];
};

type ListResponse = { items?: GoogleEvent[]; nextPageToken?: string; nextSyncToken?: string };

export class HttpGoogleCalendarApi implements GoogleCalendarApi {
  private readonly auth: GoogleAuth;
  private readonly fetchFn: FetchFn;

  constructor(settings: GoogleSettings, fetchFn: FetchFn = (url, init) => fetch(url, init)) {
    this.auth = new GoogleAuth(settings, fetchFn);
    this.fetchFn = fetchFn;
  }

  authorizationUrl(redirectUri: string, state: string, service?: GoogleService): string {
    return this.auth.authorizationUrl(redirectUri, state, service);
  }

  scopes(refreshToken: string): Promise<string[]> {
    return this.auth.scopes(refreshToken);
  }

  redeem(code: string, redirectUri: string): Promise<string> {
    return this.auth.redeem(code, redirectUri);
  }

  async listCalendars(refreshToken: string): Promise<GoogleCalendar[]> {
    const response = await this.send(refreshToken, "/users/me/calendarList?minAccessRole=writer");
    const items = (await this.bodyOf<CalendarListResponse>(response)).items ?? [];
    return items
      .toSorted((first, second) => Number(second.primary ?? false) - Number(first.primary ?? false))
      .map(({ id, summary, summaryOverride }) => ({ id, name: summaryOverride ?? summary ?? id }));
  }

  async listChanges(
    refreshToken: string,
    calendarId: string,
    cursor: EventCursor,
  ): Promise<EventPage | null> {
    const parameters = parametersOf(cursor);
    const events: GoogleEvent[] = [];
    let pageToken: string | undefined;
    for (;;) {
      const response = await this.send(
        refreshToken,
        `${eventsPath(calendarId)}?${new URLSearchParams({ ...parameters, maxResults: "2500", ...(pageToken && { pageToken }) })}`,
      );
      if (response.status === 410) return null;
      const page = await this.bodyOf<ListResponse>(response);
      events.push(...(page.items ?? []));
      pageToken = page.nextPageToken;
      if (pageToken === undefined) return { events, syncToken: page.nextSyncToken ?? null };
    }
  }

  async listBetween(
    refreshToken: string,
    calendarId: string,
    from: Date,
    to: Date,
  ): Promise<GoogleEvent[]> {
    const parameters = new URLSearchParams({
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
    });
    const response = await this.send(refreshToken, `${eventsPath(calendarId)}?${parameters}`);
    return (await this.bodyOf<ListResponse>(response)).items ?? [];
  }

  async find(
    refreshToken: string,
    calendarId: string,
    eventId: string,
  ): Promise<GoogleEvent | null> {
    const path = `${eventsPath(calendarId)}/${encodeURIComponent(eventId)}`;
    return this.eventOrNull(await this.send(refreshToken, path));
  }

  async remove(refreshToken: string, calendarId: string, eventId: string): Promise<void> {
    const path = `${eventsPath(calendarId)}/${encodeURIComponent(eventId)}`;
    const response = await this.send(refreshToken, path, { method: "DELETE" });
    if (response.ok || response.status === 404 || response.status === 410) return;
    await this.bodyOf(response);
  }

  async insert(
    refreshToken: string,
    calendarId: string,
    event: NewGoogleEvent,
  ): Promise<GoogleEvent | null> {
    const request = { method: "POST", body: event };
    const response = await this.send(refreshToken, eventsPath(calendarId), request);
    if (response.status === 409) return null;
    return this.bodyOf<GoogleEvent>(response);
  }

  async patch(
    refreshToken: string,
    calendarId: string,
    eventId: string,
    changes: GoogleEventChanges,
  ): Promise<GoogleEvent | null> {
    const path = `${eventsPath(calendarId)}/${encodeURIComponent(eventId)}`;
    const request = { method: "PATCH", body: changes };
    return this.eventOrNull(await this.send(refreshToken, path, request));
  }

  private async eventOrNull(response: Response): Promise<GoogleEvent | null> {
    if (response.status === 404 || response.status === 410) return null;
    return this.bodyOf<GoogleEvent>(response);
  }

  private async bodyOf<Body>(response: Response): Promise<Body> {
    if (response.status === 401) throw new GoogleAccessRevokedError("acesso recusado");
    if (!response.ok) throw new Error(`A Agenda do Google respondeu ${response.status}.`);
    return (await response.json()) as Body;
  }

  private async send(
    refreshToken: string,
    path: string,
    { method = "GET", body }: { method?: string; body?: unknown } = {},
  ): Promise<Response> {
    const token = await this.auth.accessToken(refreshToken);
    return this.fetchFn(`${API_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT_IN_MS),
    });
  }
}
