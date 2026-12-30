import { gitHubTokenSchema } from "@prumo/shared/schemas/connection.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { GitHubConnectionService } from "../services/github-connection.service.ts";

const factory = createFactory();

export class GitHubConnectionController {
  private readonly connectionService: GitHubConnectionService;

  constructor(connectionService: GitHubConnectionService) {
    this.connectionService = connectionService;
  }

  readonly show = factory.createHandlers(async (context) =>
    context.json({ status: await this.connectionService.status() }, 200),
  );

  readonly repositories = factory.createHandlers(async (context) =>
    context.json({ repositories: await this.connectionService.listRepositories() }, 200),
  );

  readonly connect = factory.createHandlers(
    validateRequest("json", gitHubTokenSchema),
    async (context) => {
      await this.connectionService.connect(context.req.valid("json").token);
      return context.body(null, 204);
    },
  );

  readonly remove = factory.createHandlers(async (context) => {
    await this.connectionService.disconnect();
    return context.body(null, 204);
  });
}
