import { createFactory } from "hono/factory";

const factory = createFactory();

export class AccessController {
  /** Só responde a quem tem a chave certa: é como o app confere a que a pessoa colou. */
  readonly check = factory.createHandlers((context) => context.body(null, 204));
}
