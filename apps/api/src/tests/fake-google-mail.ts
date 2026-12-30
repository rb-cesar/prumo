import type { GoogleMailApi, MailMessage } from "../infra/google/google-mail-api.ts";

/** O Gmail na memória: a busca devolve tudo, do jeito que o teste pôs. */
export class FakeGoogleMail implements GoogleMailApi {
  messages: MailMessage[] = [];
  readonly queries: string[] = [];
  isAllowed = true;

  async allowsMail(): Promise<boolean> {
    return this.isAllowed;
  }

  async search(_refreshToken: string, query: string): Promise<string[]> {
    this.queries.push(query);
    return this.messages.map(({ id }) => id);
  }

  async find(_refreshToken: string, id: string): Promise<MailMessage | null> {
    return this.messages.find((message) => message.id === id) ?? null;
  }
}
