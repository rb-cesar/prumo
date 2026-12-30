import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryGoogleConnectionRepository } from "../repositories/google-connection.repository.ts";
import { FakeGoogleMail } from "../tests/fake-google-mail.ts";
import { FixedClock } from "../tests/fixed-clock.ts";
import { CalendarConnectionService } from "./calendar-connection.service.ts";
import { GmailService } from "./gmail.service.ts";

const clock = new FixedClock("2026-12-22");

const message = (id: string, html: string) => ({
  id,
  snippet: "Sua fatura fechou &amp; vence dia 5",
  internalDate: String(clock.now().getTime()),
  payload: {
    mimeType: "multipart/alternative",
    headers: [
      { name: "From", value: "Banco <aviso@banco.com>" },
      { name: "Subject", value: "Fatura de dezembro" },
    ],
    parts: [{ mimeType: "text/html", body: { data: Buffer.from(html).toString("base64url") } }],
  },
});

describe("GmailService", () => {
  const mail = new FakeGoogleMail();
  let service: GmailService;

  beforeEach(async () => {
    mail.messages = [message("m1", "<style>p{}</style><p>Vence dia 5.</p>")];
    mail.queries.length = 0;
    const repository = new InMemoryGoogleConnectionRepository();
    await repository.save({ ...(await repository.find()), refreshToken: "acesso" });
    const connectionService = new CalendarConnectionService(repository, null, clock);
    // A conexão só precisa dizer que há acesso: quem fala com o Google é o Gmail de mentira.
    connectionService.use = async (work) => ({ result: await work(null as never, "acesso") });
    service = new GmailService({
      connectionService,
      connectionRepository: repository,
      mail,
      clock,
    });
  });

  it("busca só na caixa de entrada, sem deixar as aspas mudarem a busca", async () => {
    const emails = await service.search({
      from: 'banco" OR in:anywhere "',
      subject: null,
      words: null,
      days: 7,
    });

    expect(mail.queries).toEqual(['in:inbox newer_than:7d from:"banco  OR in:anywhere  "']);
    expect(emails).toMatchObject([
      { email: "m1", assunto: "Fatura de dezembro", trecho: "Sua fatura fechou & vence dia 5" },
    ]);
  });

  it("lê o texto de um e-mail que só veio em HTML", async () => {
    expect(await service.read("m1")).toMatchObject({ texto: "Vence dia 5." });
    expect(await service.read("outro")).toBe("email-not-found");
  });

  it("na primeira olhada só marca o ponto; depois conta o que chegou", async () => {
    const first = await service.listen();
    expect(first.signals).toEqual([]);
    await first.commit();

    const second = await service.listen();

    expect(second.signals).toMatchObject([{ type: "email-received", key: "m1" }]);
  });
});
