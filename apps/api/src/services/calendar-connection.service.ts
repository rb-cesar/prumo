import type {
  CalendarStatus,
  ConnectionRefusal,
  GoogleService,
} from "@prumo/shared/schemas/connection.schema";
import { ValidationError } from "../helpers/application-error.ts";
import type { Clock } from "../infra/clock.ts";
import {
  GoogleAccessRevokedError,
  type GoogleCalendar,
  type GoogleCalendarApi,
} from "../infra/google/google-calendar-api.ts";
import {
  type GoogleConnectionRepository,
  NO_CONNECTION,
} from "../repositories/google-connection.repository.ts";

/** Quanto tempo a pessoa tem para autorizar na tela do Google. */
const STATE_LIFETIME_IN_MS = 10 * 60_000;

/** A conta do Google da pessoa: conectar, desconectar e usar o acesso dela. */
export class CalendarConnectionService {
  private readonly repository: GoogleConnectionRepository;
  /** `null`: este lugar não tem as credenciais do Google. */
  private readonly google: GoogleCalendarApi | null;
  private readonly clock: Clock;

  constructor(
    repository: GoogleConnectionRepository,
    google: GoogleCalendarApi | null,
    clock: Clock,
  ) {
    this.repository = repository;
    this.google = google;
    this.clock = clock;
  }

  async status(): Promise<CalendarStatus> {
    if (this.google === null) return "unavailable";
    const { refreshToken, needsReconnect } = await this.repository.find();
    if (refreshToken === null) return "disconnected";
    return needsReconnect ? "expired" : "connected";
  }

  /** O endereço da tela do Google onde a pessoa autoriza. */
  async startAuthorization(redirectUri: string, service?: GoogleService): Promise<string> {
    const google = this.requireGoogle();
    const state = crypto.randomUUID();
    await this.repository.save({
      ...(await this.repository.find()),
      pendingState: state,
      stateExpiresAt: new Date(this.clock.now().getTime() + STATE_LIFETIME_IN_MS),
    });
    return google.authorizationUrl(redirectUri, state, service);
  }

  /** A volta do Google. `false` se o pedido não é o que o Prumo fez, ou demorou demais. */
  async completeAuthorization(code: string, state: string, redirectUri: string): Promise<boolean> {
    const google = this.requireGoogle();
    const before = await this.repository.find();
    const { pendingState, stateExpiresAt } = before;
    const isExpected =
      pendingState === state && stateExpiresAt !== null && this.clock.now() < stateExpiresAt;
    if (!isExpected) return false;
    const refreshToken = await google.redeem(code, redirectUri);
    // Conta nova, contagem nova: o que já estava na agenda não dispara fluxo. Quem só liberou mais uma
    // permissão, com a conexão funcionando, continua de onde parou.
    const isRenewal = before.refreshToken !== null && !before.needsReconnect;
    const { syncToken, syncedAt, mailCheckedAt } = isRenewal ? before : NO_CONNECTION;
    const kept = { syncToken, syncedAt, mailCheckedAt };
    await this.repository.save({ ...NO_CONNECTION, ...kept, refreshToken });
    return true;
  }

  /** Vazio quando não há conta conectada. */
  async listCalendars(): Promise<GoogleCalendar[]> {
    const used = await this.use((google, refreshToken) => google.listCalendars(refreshToken));
    return used?.result ?? [];
  }

  disconnect(): Promise<void> {
    return this.repository.save(NO_CONNECTION);
  }

  /**
   * Faz `work` com o acesso da pessoa. `null` se não há conta conectada, ou se o Google a recusou.
   */
  async use<Result>(
    work: (google: GoogleCalendarApi, refreshToken: string) => Promise<Result>,
  ): Promise<{ result: Result } | null> {
    const { google } = this;
    if (google === null) return null;
    const { refreshToken, needsReconnect } = await this.repository.find();
    if (refreshToken === null || needsReconnect) return null;
    try {
      return { result: await work(google, refreshToken) };
    } catch (error) {
      if (!(error instanceof GoogleAccessRevokedError)) throw error;
      await this.repository.save({ ...(await this.repository.find()), needsReconnect: true });
      return null;
    }
  }

  private requireGoogle(): GoogleCalendarApi {
    if (this.google === null) {
      throw new ValidationError<ConnectionRefusal>("calendar-unavailable");
    }
    return this.google;
  }
}
