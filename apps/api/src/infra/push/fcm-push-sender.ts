/* Os avisos pelo Firebase Cloud Messaging, o serviço de notificações do Android, em HTTP puro. */

import type { PhoneAlert, PushSender } from "./push-sender.ts";

/** Os campos usados do arquivo de chave da conta de serviço. */
export type ServiceAccount = { project_id: string; client_email: string; private_key: string };

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const GRANT_TYPE = "urn:ietf:params:oauth:grant-type:jwt-bearer";
/** O canal que o app cria no Android. */
const CHANNEL_ID = "default";
const HOUR_IN_SECONDS = 3600;
const TIMEOUT_IN_MS = 10_000;
const RSA = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

const encoded = (value: object) => base64Url(new TextEncoder().encode(JSON.stringify(value)));

export class FcmPushSender implements PushSender {
  private readonly account: ServiceAccount;
  private readonly fetchFn: FetchFn;
  private access: { token: string; expiresAt: number } | null = null;

  constructor(account: ServiceAccount, fetchFn: FetchFn = (url, init) => fetch(url, init)) {
    this.account = account;
    this.fetchFn = fetchFn;
  }

  async send(token: string, alert: PhoneAlert): Promise<"sent" | "unknown-device"> {
    const url = `https://fcm.googleapis.com/v1/projects/${this.account.project_id}/messages:send`;
    const response = await this.fetchFn(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await this.accessToken()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token,
          notification: alert,
          android: { priority: "high", notification: { channel_id: CHANNEL_ID } },
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_IN_MS),
    });
    if (response.ok) return "sent";
    // 404: o app foi desinstalado ou o endereço trocou.
    if (response.status === 404) return "unknown-device";
    throw new Error(`Aviso recusado pelo Firebase (${response.status}): ${await response.text()}`);
  }

  private async accessToken(): Promise<string> {
    if (this.access !== null && this.access.expiresAt > Date.now()) return this.access.token;
    const response = await this.fetchFn(TOKEN_URL, {
      method: "POST",
      body: new URLSearchParams({ grant_type: GRANT_TYPE, assertion: await this.assertion() }),
      signal: AbortSignal.timeout(TIMEOUT_IN_MS),
    });
    if (!response.ok) throw new Error(`Chave do Firebase recusada (${response.status})`);
    const { access_token: token, expires_in: seconds } = (await response.json()) as {
      access_token: string;
      expires_in: number;
    };
    // Um minuto de folga, para não usar um acesso que vence no caminho.
    this.access = { token, expiresAt: Date.now() + (seconds - 60) * 1000 };
    return token;
  }

  /** O pedido de acesso, assinado com a chave da conta de serviço. */
  private async assertion(): Promise<string> {
    const pem = this.account.private_key.replace(/-----[^-]+-----|\s/g, "");
    const der = Uint8Array.from(atob(pem), (character) => character.charCodeAt(0));
    const key = await crypto.subtle.importKey("pkcs8", der, RSA, false, ["sign"]);
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: this.account.client_email,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + HOUR_IN_SECONDS,
    };
    const unsigned = `${encoded({ alg: "RS256", typ: "JWT" })}.${encoded(claims)}`;
    const signature = await crypto.subtle.sign(RSA, key, new TextEncoder().encode(unsigned));
    return `${unsigned}.${base64Url(new Uint8Array(signature))}`;
  }
}
