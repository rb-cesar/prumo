import { createFactory } from "hono/factory";
import type { ActivityService } from "../services/activity.service.ts";

const factory = createFactory();

export class ActivityController {
  private readonly activityService: ActivityService;

  constructor(activityService: ActivityService) {
    this.activityService = activityService;
  }

  readonly read = factory.createHandlers(async (context) =>
    context.json(await this.activityService.recent(), 200),
  );
}
