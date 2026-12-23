import { createFactory } from "hono/factory";

const factory = createFactory();

export class AccessController {
  /** O app usa para testar a chave que a pessoa colou. */
  readonly check = factory.createHandlers((context) => context.body(null, 204));
}
