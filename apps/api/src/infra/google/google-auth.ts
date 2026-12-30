/* O acesso à conta do Google: a tela de autorização e a troca de chaves, em HTTP puro. */

import type { GoogleService } from "@prumo/shared/schemas/connection.schema";

export type GoogleSettings = { clientId: string; clientSecret: string };

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

/** Falta a permissão, ou a API não está ativada no Google Cloud. */
export class GoogleForbiddenError extends Error {}

/** O Google não aceita mais o acesso: a pessoa precisa conectar de novo. */
export class GoogleAccessRevokedError extends Error {}

const AUTHORIZATION_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

/** A permissão de cada serviço. Do Drive, só os arquivos que o app criou; do Gmail, só ler. */
export const SERVICE_SCOPES: Record<GoogleService, readonly string[]> = {
  calendar: [
    "https://www.googleapis.com/auth/calendar.events",
    "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  ],
  files: ["https://www.googleapis.com/auth/drive.file"],
  mail: ["https://www.googleapis.com/auth/gmail.readonly"],
};

export const TIMEOUT_IN_MS = 10_000;
/** Pede outro acesso um pouco antes de o atual vencer. */
const EXPIRY_MARGIN_IN_MS = 60_000;

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
};

type Access = { refreshToken: string; token: string; scopes: string[]; expiresAt: number };

export class GoogleAuth {
  private readonly settings: GoogleSettings;
  private readonly fetchFn: FetchFn;
  private access: Access | null = null;

  constructor(settings: GoogleSettings, fetchFn: FetchFn) {
    this.settings = settings;
    this.fetchFn = fetchFn;
  }

  authorizationUrl(redirectUri: string, state: string, service?: GoogleService): string {
    const wanted = service ? SERVICE_SCOPES[service] : Object.values(SERVICE_SCOPES).flat();
    const parameters = new URLSearchParams({
      client_id: this.settings.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: wanted.join(" "),
      // Para o acesso continuar valendo com o app fechado.
      access_type: "offline",
      prompt: "consent",
      // O que a pessoa já tinha liberado continua valendo no acesso novo.
      include_granted_scopes: "true",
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

  async accessToken(refreshToken: string): Promise<string> {
    return (await this.currentAccess(refreshToken)).token;
  }

  /** O que a pessoa liberou neste acesso. */
  async scopes(refreshToken: string): Promise<string[]> {
    return (await this.currentAccess(refreshToken)).scopes;
  }

  private async currentAccess(refreshToken: string): Promise<Access> {
    const { access } = this;
    if (access?.refreshToken === refreshToken && Date.now() < access.expiresAt) return access;
    const response = await this.requestToken({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    });
    this.access = {
      refreshToken,
      token: response.access_token ?? "",
      scopes: response.scope?.split(" ") ?? [],
      expiresAt: Date.now() + (response.expires_in ?? 0) * 1000 - EXPIRY_MARGIN_IN_MS,
    };
    return this.access;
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
