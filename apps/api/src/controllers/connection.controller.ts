import { createFactory } from "hono/factory";
import { z } from "zod";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { CalendarConnectionService } from "../services/calendar-connection.service.ts";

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

  constructor(connectionService: CalendarConnectionService) {
    this.connectionService = connectionService;
  }

  readonly show = factory.createHandlers(async (context) =>
    context.json({ status: await this.connectionService.status() }, 200),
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
        ? context.html(page("Agenda conectada. Pode voltar ao Prumo."), 200)
        : context.html(page("Não deu para conectar. Volte ao Prumo e tente de novo."), 400);
    },
  );
}
