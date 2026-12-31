import type { ListedEmail } from "trama-engine";
import type { Clock } from "../../infra/clock.ts";
import type { GmailService } from "../gmail.service.ts";
import type { RoutineFindings, RoutineItem } from "../routine.service.ts";

const DAY_IN_MS = 86_400_000;

/** Resume os e-mails numa chamada de IA só. */
export type MailSummarizer = { summarize(lines: readonly string[]): Promise<string> };

const lineOf = ({ de, assunto }: ListedEmail) =>
  `${de.replace(/\s*<.*>$/, "").replaceAll('"', "")}: ${assunto || "(sem assunto)"}`;

/** Os e-mails que chegaram desde a última rodada, sem promoções nem redes sociais. */
export class NewEmailsItem implements RoutineItem {
  readonly name = "emails";
  private readonly gmail: GmailService;
  private readonly summarizer: MailSummarizer | null;

  private readonly clock: Clock;

  constructor(gmail: GmailService, summarizer: MailSummarizer | null, clock: Clock) {
    this.gmail = gmail;
    this.summarizer = summarizer;
    this.clock = clock;
  }

  async run(since: Date | null): Promise<RoutineFindings> {
    const emails = await this.gmail.arrivedSince(
      since ?? new Date(this.clock.now().getTime() - DAY_IN_MS),
    );
    if (typeof emails === "string" || emails.length === 0) return { emails: null };
    return { emails: { count: emails.length, summary: await this.summaryOf(emails) } };
  }

  /** Sem a IA, ou se ela falhar, ficam o remetente e o assunto: o aviso não se perde. */
  private async summaryOf(emails: readonly ListedEmail[]): Promise<string> {
    const lines = emails.map(lineOf);
    const plain = lines.join("\n");
    if (this.summarizer === null) return plain;
    try {
      const snippets = emails.map((email, index) => `${lines[index]} — ${email.trecho}`);
      return (await this.summarizer.summarize(snippets)).trim() || plain;
    } catch (error) {
      console.error(error);
      return plain;
    }
  }
}
