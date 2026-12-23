/*
 * O que o Prumo pede à Agenda do Google, em HTTP puro: entra com a conta da pessoa e lê e escreve nas
 * agendas dela.
 */

export type GoogleSettings = { clientId: string; clientSecret: string };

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

/** O Google não aceita mais o acesso: a pessoa precisa conectar de novo. */
export class GoogleAccessRevokedError extends Error {}

export type GoogleCalendarApi = {
  authorizationUrl(redirectUri: string, state: string): string;
  /** Troca o código da autorização pelo acesso duradouro. */
  redeem(code: string, redirectUri: string): Promise<string>;
  /** As agendas em que a pessoa pode escrever, a principal primeiro. */
  listCalendars(refreshToken: string): Promise<GoogleCalendar[]>;
  /** Sem `syncToken`, traz o que vem de `from` em diante; `null` se o token venceu. */
  listChanges(
    refreshToken: string,
    calendarId: string,
    cursor: { syncToken: string } | { from: Date },
  ): Promise<EventPage | null>;
  /** As ocorrências que começam entre os dois momentos. */
  listBetween(
    refreshToken: string,
    calendarId: string,
    from: Date,
    to: Date,
  ): Promise<GoogleEvent[]>;
  find(refreshToken: string, calendarId: string, eventId: string): Promise<GoogleEvent | null>;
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

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const AUTHORIZATION_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API_URL = "https://www.googleapis.com/calendar/v3";
/** Os eventos e a lista das agendas: o Prumo não vê nem mexe no resto da conta. */
const SCOPE = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
].join(" ");

const eventsPath = (calendarId: string) => `/calendars/${encodeURIComponent(calendarId)}/events`;

const TIMEOUT_IN_MS = 10_000;
/** Pede outro acesso um pouco antes de o atual vencer. */
const EXPIRY_MARGIN_IN_MS = 60_000;

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
};

type CalendarListResponse = {
  items?: { id: string; summary?: string; summaryOverride?: string; primary?: boolean }[];
};

type ListResponse = { items?: GoogleEvent[]; nextPageToken?: string; nextSyncToken?: string };

export class HttpGoogleCalendarApi implements GoogleCalendarApi {
  private readonly settings: GoogleSettings;
  private readonly fetchFn: FetchFn;
  private access: { refreshToken: string; token: string; expiresAt: number } | null = null;

  constructor(settings: GoogleSettings, fetchFn: FetchFn = (url, init) => fetch(url, init)) {
    this.settings = settings;
    this.fetchFn = fetchFn;
  }

  authorizationUrl(redirectUri: string, state: string): string {
    const parameters = new URLSearchParams({
      client_id: this.settings.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: SCOPE,
      // Para o acesso continuar valendo com o app fechado.
      access_type: "offline",
      prompt: "consent",
      state,
    });
    return `${AUTHORIZATION_URL}?${parameters}`;
  }

  async redeem(code: string, redirectUri: string): Promise<string> {
    const { refresh_token } = await this.requestToken({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    });
    if (refresh_token === undefined) throw new Error("O Google não entregou o acesso duradouro.");
    return refresh_token;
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
    cursor: { syncToken: string } | { from: Date },
  ): Promise<EventPage | null> {
    const parameters: Record<string, string> =
      "syncToken" in cursor
        ? { syncToken: cursor.syncToken }
        : { timeMin: cursor.from.toISOString() };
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
    const token = await this.accessToken(refreshToken);
    return this.fetchFn(`${API_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT_IN_MS),
    });
  }

  private async accessToken(refreshToken: string): Promise<string> {
    const { access } = this;
    if (access?.refreshToken === refreshToken && Date.now() < access.expiresAt) return access.token;
    const response = await this.requestToken({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    });
    const token = response.access_token ?? "";
    const expiresAt = Date.now() + (response.expires_in ?? 0) * 1000 - EXPIRY_MARGIN_IN_MS;
    this.access = { refreshToken, token, expiresAt };
    return token;
  }

  private async requestToken(grant: Record<string, string>): Promise<TokenResponse> {
    const response = await this.fetchFn(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        ...grant,
        client_id: this.settings.clientId,
        client_secret: this.settings.clientSecret,
      }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_IN_MS),
    });
    const body = (await response.json()) as TokenResponse;
    if (body.error === "invalid_grant") throw new GoogleAccessRevokedError("acesso revogado");
    if (!response.ok) throw new Error(`O Google recusou o pedido de acesso: ${body.error}.`);
    return body;
  }
}
