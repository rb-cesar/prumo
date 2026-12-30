import { newSpreadsheetSchema } from "@prumo/shared/schemas/connection.schema";
import { createFactory } from "hono/factory";
import { z } from "zod";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { CalendarConnectionService } from "../services/calendar-connection.service.ts";
import type { GmailService } from "../services/gmail.service.ts";
import type { GoogleFilesService } from "../services/google-files.service.ts";

const factory = createFactory();

const CALLBACK_PATH = "/connections/google/callback";

/** Para onde o Google devolve a pessoa: esta mesma API. */
const redirectUriOf = (requestUrl: string) => new URL(CALLBACK_PATH, requestUrl).href;

const page = (message: string) => `<!doctype html>
<html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Prumo</title>
<body style="font-family: sans-serif; background: #0d121c; color: #fff; padding: 2rem">
<p>${message}</p></body></html>`;

const callbackSchema = z.object({ code: z.string().optional(), state: z.string().optional() });

export class ConnectionController {
  private readonly connectionService: CalendarConnectionService;

  private readonly filesService: GoogleFilesService;

  private readonly mailService: GmailService;

  constructor(
    connectionService: CalendarConnectionService,
    filesService: GoogleFilesService,
    mailService: GmailService,
  ) {
    this.mailService = mailService;
    this.connectionService = connectionService;
    this.filesService = filesService;
  }

  readonly show = factory.createHandlers(async (context) => {
    // Primeiro os arquivos: se o Google recusar o acesso aqui, a situação já sai certa.
    const allowsFiles = await this.filesService.allowsFiles().catch((error) => {
      console.error(error);
      return false;
    });
    const allowsMail = await this.mailService.allowsMail().catch((error) => {
      console.error(error);
      return false;
    });
    const status = await this.connectionService.status();
    return context.json({ status, allowsFiles, allowsMail }, 200);
  });

  readonly spreadsheets = factory.createHandlers(async (context) =>
    context.json(await this.filesService.listSpreadsheets(), 200),
  );

  readonly spreadsheetRows = factory.createHandlers(async (context) =>
    context.json(await this.filesService.sampleRows(context.req.param("spreadsheetId") ?? ""), 200),
  );

  readonly addSpreadsheet = factory.createHandlers(
    validateRequest("json", newSpreadsheetSchema),
    async (context) => {
      const { name } = context.req.valid("json");
      return context.json(await this.filesService.addSpreadsheet(name), 201);
    },
  );

  readonly calendars = factory.createHandlers(async (context) =>
    context.json({ calendars: await this.connectionService.listCalendars() }, 200),
  );

  readonly authorize = factory.createHandlers(async (context) => {
    const url = await this.connectionService.startAuthorization(redirectUriOf(context.req.url));
    return context.json({ url }, 201);
  });

  readonly remove = factory.createHandlers(async (context) => {
    await this.connectionService.disconnect();
    return context.body(null, 204);
  });

  /** Aberta sem chave: quem chega é o navegador, vindo do Google. O `state` prova o pedido. */
  readonly callback = factory.createHandlers(
    validateRequest("query", callbackSchema),
    async (context) => {
      const { code, state } = context.req.valid("query");
      const isConnected =
        code !== undefined &&
        state !== undefined &&
        (await this.connectionService.completeAuthorization(
          code,
          state,
          redirectUriOf(context.req.url),
        ));
      return isConnected
        ? context.html(page("Google conectado. Pode voltar ao Prumo."), 200)
        : context.html(page("Não deu para conectar. Volte ao Prumo e tente de novo."), 400);
    },
  );
}
