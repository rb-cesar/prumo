import {
  type EventPage,
  GoogleAccessRevokedError,
  type GoogleCalendarApi,
  type GoogleEvent,
  type GoogleEventChanges,
} from "../infra/google/google-calendar-api.ts";

/** Uma agenda na memória, que conta o que mudou como a do Google: desde o último token. */
export class FakeGoogleCalendar implements GoogleCalendarApi {
  readonly events = new Map<string, GoogleEvent>();
  isRevoked = false;
  private changedIds: string[] = [];
  private version = 0;
  /** Depois do "agora" dos testes, para as mudanças contarem como novas. */
  private readonly baseTime = Date.parse("2027-01-01T00:00:00Z");

  personAdds(id: string, summary: string, dateTime: string): void {
    this.write({
      id,
      summary,
      created: this.nextMoment(),
      start: { dateTime },
      end: { dateTime },
    });
  }

  personMoves(id: string, dateTime: string): void {
    this.write({ ...this.require(id), start: { dateTime }, end: { dateTime } });
  }

  authorizationUrl(redirectUri: string, state: string): string {
    return `https://google.test/auth?redirect_uri=${redirectUri}&state=${state}`;
  }

  async redeem(): Promise<string> {
    return "acesso";
  }

  async listChanges(
    _refreshToken: string,
    cursor: { syncToken: string } | { from: Date },
  ): Promise<EventPage> {
    this.requireAccess();
    const ids = "syncToken" in cursor ? this.changedIds.splice(0) : [];
    return { events: ids.map((id) => this.require(id)), syncToken: "token" };
  }

  async listBetween(): Promise<GoogleEvent[]> {
    this.requireAccess();
    return [];
  }

  async find(_refreshToken: string, eventId: string): Promise<GoogleEvent | null> {
    return this.events.get(eventId) ?? null;
  }

  async insert(_refreshToken: string, event: GoogleEvent): Promise<GoogleEvent | null> {
    if (this.events.has(event.id)) return null;
    return this.write({ ...event, created: this.nextMoment() });
  }

  async patch(
    _refreshToken: string,
    eventId: string,
    changes: GoogleEventChanges,
  ): Promise<GoogleEvent | null> {
    return this.write({ ...this.require(eventId), ...changes });
  }

  private write(event: GoogleEvent): GoogleEvent {
    const written = { ...event, updated: this.nextMoment() };
    this.events.set(event.id, written);
    this.changedIds.push(event.id);
    return written;
  }

  private nextMoment(): string {
    this.version += 1;
    return new Date(this.baseTime + this.version * 1000).toISOString();
  }

  private require(id: string): GoogleEvent {
    const event = this.events.get(id);
    if (event === undefined) throw new Error(`Não há evento ${id}.`);
    return event;
  }

  private requireAccess(): void {
    if (this.isRevoked) throw new GoogleAccessRevokedError("revogado");
  }
}
