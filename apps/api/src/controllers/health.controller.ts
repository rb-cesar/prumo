import { createFactory } from "hono/factory";

const factory = createFactory();

export class HealthController {
  /** Só diz que a API está no ar. Serve também para acordá-la. */
  readonly check = factory.createHandlers((context) => context.json({ status: "ok" as const }));
}
