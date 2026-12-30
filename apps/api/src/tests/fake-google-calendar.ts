import {
  type EventPage,
  GoogleAccessRevokedError,
  type GoogleCalendar,
  type GoogleCalendarApi,
  type GoogleEvent,
  type GoogleEventChanges,
  type NewGoogleEvent,
} from "../infra/google/google-calendar-api.ts";

type Stored = GoogleEvent & { calendarId: string };

/** Agendas na memória, que contam o que mudou como as do Google: desde o último token. */
export class FakeGoogleCalendar implements GoogleCalendarApi {
  readonly events = new Map<string, Stored>();
  /** Quantas vezes se perguntou o que mudou. */
  listCount = 0;
  isRevoked = false;
  private changedIds: string[] = [];
  private version = 0;
  /** Depois do "agora" dos testes, para as mudanças contarem como novas. */
  private readonly baseTime = Date.parse("2027-01-01T00:00:00Z");

  async remove(_refreshToken: string, _calendarId: string, eventId: string): Promise<void> {
    this.events.delete(eventId);
  }

  personAdds(id: string, summary: string, dateTime: string, calendarId = "pessoal"): void {
    this.write({
      id,
      calendarId,
      summary,
      created: this.nextMoment(),
      start: { dateTime },
      end: { dateTime },
    });
  }

  personMoves(id: string, dateTime: string): void {
    this.write({ ...this.require(id), start: { dateTime }, end: { dateTime } });
  }

  granted: string[] = [];

  async scopes(): Promise<string[]> {
    return this.granted;
  }

  authorizationUrl(redirectUri: string, state: string): string {
    return `https://google.test/auth?redirect_uri=${redirectUri}&state=${state}`;
  }

  async redeem(): Promise<string> {
    return "acesso";
  }

  async listCalendars(): Promise<GoogleCalendar[]> {
    this.requireAccess();
    return [
      { id: "pessoal", name: "Pessoal" },
      { id: "trabalho", name: "Trabalho" },
    ];
  }

  async listChanges(
    _refreshToken: string,
    calendarId: string,
    cursor: { syncToken: string } | { from: Date },
  ): Promise<EventPage> {
    this.requireAccess();
    this.listCount += 1;
    const isHere = (id: string) => this.require(id).calendarId === calendarId;
    const ids = "syncToken" in cursor ? this.changedIds.filter(isHere) : [];
    this.changedIds = this.changedIds.filter((id) => !isHere(id));
    return { events: ids.map((id) => this.require(id)), syncToken: "token" };
  }

  async listBetween(): Promise<GoogleEvent[]> {
    this.requireAccess();
    return [];
  }

  async find(_refreshToken: string, calendarId: string, eventId: string) {
    const event = this.events.get(eventId);
    return event?.calendarId === calendarId ? event : null;
  }

  async insert(_refreshToken: string, calendarId: string, event: NewGoogleEvent) {
    if (this.events.has(event.id)) return null;
    const created = { ...(event as GoogleEvent), calendarId, created: this.nextMoment() };
    return this.write(created);
  }

  async patch(
    _refreshToken: string,
    _calendarId: string,
    eventId: string,
    changes: GoogleEventChanges,
  ): Promise<GoogleEvent | null> {
    return this.write({ ...this.require(eventId), ...(changes as Partial<GoogleEvent>) });
  }

  private write(event: Stored): GoogleEvent {
    const written = { ...event, updated: this.nextMoment() };
    this.events.set(event.id, written);
    this.changedIds.push(event.id);
    return written;
  }

  private nextMoment(): string {
    this.version += 1;
    return new Date(this.baseTime + this.version * 1000).toISOString();
  }

  private require(id: string): Stored {
    const event = this.events.get(id);
    if (event === undefined) throw new Error(`Não há evento ${id}.`);
    return event;
  }

  private requireAccess(): void {
    if (this.isRevoked) throw new GoogleAccessRevokedError("revogado");
  }
}
