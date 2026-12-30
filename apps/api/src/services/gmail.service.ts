import {
  type EmailActions,
  type EmailFailure,
  type EmailSearch,
  type ExternalAdapter,
  type ExternalReading,
  emailEventFactory,
  GMAIL_SERVICE,
  type ListedEmail,
} from "trama-engine";
import type { Clock } from "../infra/clock.ts";
import { GoogleForbiddenError } from "../infra/google/google-auth.ts";
import type { GoogleMailApi } from "../infra/google/google-mail-api.ts";
import { emailOf, receivedAtOf, textOfEmail } from "../mappers/email.mapper.ts";
import type { GoogleConnectionRepository } from "../repositories/google-connection.repository.ts";
import type { CalendarConnectionService } from "./calendar-connection.service.ts";

/** Cada e-mail é um pedido à parte ao Google, e o servidor grátis limita quantos cabem. */
const MOST_READ = 20;
/** Folga para o relógio do Google não estar igual ao daqui. Repetidos caem pela chave do sinal. */
const CLOCK_SKEW_IN_MS = 60_000;

const NOTHING: ExternalReading = { signals: [], commit: async () => {} };

type GmailDependencies = {
  connectionService: CalendarConnectionService;
  connectionRepository: GoogleConnectionRepository;
  /** `null`: este lugar não tem as credenciais do Google. */
  mail: GoogleMailApi | null;
  clock: Clock;
};

/** O que se escreveu, como um termo só da busca do Gmail. */
const term = (text: string) => `"${text.replaceAll('"', " ")}"`;

function queryOf({ from, subject, words, days }: EmailSearch): string {
  return [
    "in:inbox",
    `newer_than:${days}d`,
    ...(from ? [`from:${term(from)}`] : []),
    ...(subject ? [`subject:${term(subject)}`] : []),
    ...(words ? [term(words)] : []),
  ].join(" ");
}

/** O Gmail como um serviço de fora da Trama Engine: conta o que chegou, busca e lê. */
export class GmailService implements ExternalAdapter, EmailActions {
  readonly service = GMAIL_SERVICE;
  private readonly dependencies: GmailDependencies;

  constructor(dependencies: GmailDependencies) {
    this.dependencies = dependencies;
  }

  status() {
    return this.dependencies.connectionService.status();
  }

  async listen(): Promise<ExternalReading> {
    const { connectionRepository, clock } = this.dependencies;
    const now = clock.now();
    const before = (await connectionRepository.find()).mailCheckedAt;
    const commit = async () => {
      const connection = await connectionRepository.find();
      await connectionRepository.save({ ...connection, mailCheckedAt: now });
    };
    // Na primeira olhada só marca o ponto de partida.
    if (before === null) return { signals: [], commit };
    const after = Math.floor((before.getTime() - CLOCK_SKEW_IN_MS) / 1000);
    const used = await this.use(async (mail, token) => {
      const ids = await mail.search(token, `in:inbox after:${after}`, MOST_READ);
      const found = await Promise.all(ids.map((id) => mail.find(token, id, false)));
      return found.flatMap((message) => {
        if (message === null) return [];
        const item = { ...emailOf(message, clock.timeZone), receivedAt: receivedAtOf(message) };
        return emailEventFactory.create("email-received", item, now) ?? [];
      });
    });
    if (typeof used === "string") return NOTHING;
    return { signals: used.result, commit };
  }

  async forget(): Promise<void> {
    const { connectionRepository } = this.dependencies;
    const connection = await connectionRepository.find();
    if (connection.mailCheckedAt === null) return;
    await connectionRepository.save({ ...connection, mailCheckedAt: null });
  }

  search(search: EmailSearch): Promise<ListedEmail[] | EmailFailure> {
    return this.matching(queryOf(search));
  }

  private async matching(query: string): Promise<ListedEmail[] | EmailFailure> {
    const { clock } = this.dependencies;
    const used = await this.use(async (mail, token) => {
      const ids = await mail.search(token, query, MOST_READ);
      return Promise.all(ids.map((id) => mail.find(token, id, false)));
    });
    if (typeof used === "string") return used;
    return used.result.flatMap((message) =>
      message === null ? [] : [emailOf(message, clock.timeZone)],
    );
  }

  /** Os da caixa de entrada desde um momento, sem promoções nem redes sociais. Não mexe nas marcas. */
  async arrivedSince(since: Date): Promise<ListedEmail[] | EmailFailure> {
    const after = Math.floor(since.getTime() / 1000);
    return this.matching(`in:inbox after:${after} -category:promotions -category:social`);
  }

  async read(email: string) {
    const used = await this.use((mail, token) => mail.find(token, email, true));
    if (typeof used === "string") return used;
    const message = used.result;
    if (message === null) return "email-not-found" as const;
    return { ...emailOf(message, this.dependencies.clock.timeZone), texto: textOfEmail(message) };
  }

  private async use<Result>(
    work: (mail: GoogleMailApi, token: string) => Promise<Result>,
  ): Promise<{ result: Result } | "not-connected" | "not-allowed"> {
    const { mail, connectionService } = this.dependencies;
    if (mail === null) return "not-connected";
    try {
      const used = await connectionService.use((_, token) => work(mail, token));
      return used ?? "not-connected";
    } catch (error) {
      if (error instanceof GoogleForbiddenError) return "not-allowed";
      throw error;
    }
  }
}
