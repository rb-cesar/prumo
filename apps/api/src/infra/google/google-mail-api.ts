/* O que se pede ao Gmail: procurar e ler. Com a permissão `gmail.readonly`, nada é enviado nem mudado. */

import {
  type FetchFn,
  GoogleAccessRevokedError,
  GoogleAuth,
  GoogleForbiddenError,
  type GoogleSettings,
  MAIL_SCOPE,
  TIMEOUT_IN_MS,
} from "./google-auth.ts";

export type MailPart = {
  mimeType?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string };
  parts?: MailPart[];
};

export type MailMessage = {
  id: string;
  /** O começo do texto, com os sinais escritos como no HTML. */
  snippet?: string;
  /** Quando chegou, em milissegundos. */
  internalDate?: string;
  payload?: MailPart;
};

export type GoogleMailApi = {
  allowsMail(refreshToken: string): Promise<boolean>;
  /** Os ids do que a busca do Gmail achou, do mais novo para o mais antigo. */
  search(refreshToken: string, query: string, most: number): Promise<string[]>;
  /** `full` traz o texto; sem ele, só quem mandou, o assunto e o começo. `null` se não existe. */
  find(refreshToken: string, id: string, full: boolean): Promise<MailMessage | null>;
};

const MESSAGES_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages";

export class HttpGoogleMailApi implements GoogleMailApi {
  private readonly auth: GoogleAuth;
  private readonly fetchFn: FetchFn;

  constructor(settings: GoogleSettings, fetchFn: FetchFn = (url, init) => fetch(url, init)) {
    this.auth = new GoogleAuth(settings, fetchFn);
    this.fetchFn = fetchFn;
  }

  async allowsMail(refreshToken: string): Promise<boolean> {
    return (await this.auth.scopes(refreshToken)).includes(MAIL_SCOPE);
  }

  async search(refreshToken: string, query: string, most: number): Promise<string[]> {
    const parameters = new URLSearchParams({ q: query, maxResults: String(most) });
    const found = await this.get<{ messages?: { id: string }[] }>(
      refreshToken,
      `${MESSAGES_URL}?${parameters}`,
    );
    return found?.messages?.map(({ id }) => id) ?? [];
  }

  find(refreshToken: string, id: string, full: boolean): Promise<MailMessage | null> {
    const format = full ? "full" : "metadata&metadataHeaders=From&metadataHeaders=Subject";
    const url = `${MESSAGES_URL}/${encodeURIComponent(id)}?format=${format}`;
    return this.get<MailMessage>(refreshToken, url);
  }

  private async get<Body>(refreshToken: string, url: string): Promise<Body | null> {
    const token = await this.auth.accessToken(refreshToken);
    const response = await this.fetchFn(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_IN_MS),
    });
    if (response.status === 401) throw new GoogleAccessRevokedError("acesso recusado");
    if (response.status === 403) {
      // O motivo do Google (API desligada, permissão que falta) só aparece aqui.
      const reason = (await response.text()).slice(0, 600);
      console.warn("O Gmail recusou o pedido:", reason);
      throw new GoogleForbiddenError("sem permissão");
    }
    // Um id que não existe (ou mal escrito) não é falha do Google.
    if (response.status === 404 || response.status === 400) return null;
    if (!response.ok) throw new Error(`O Google respondeu ${response.status}.`);
    return (await response.json()) as Body;
  }
}
