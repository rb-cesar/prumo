import { createFactory } from "hono/factory";

const factory = createFactory();

export class HealthController {
  /** Também serve para acordar a API. */
  readonly check = factory.createHandlers((context) => context.json({ status: "ok" as const }));
}
