import { routineWindowSchema } from "@prumo/shared/schemas/routine.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { RoutineService } from "../services/routine.service.ts";

const factory = createFactory();

export class RoutineController {
  private readonly routineService: RoutineService;

  constructor(routineService: RoutineService) {
    this.routineService = routineService;
  }

  readonly show = factory.createHandlers(async (context) =>
    context.json(await this.routineService.read(), 200),
  );

  readonly save = factory.createHandlers(
    validateRequest("json", routineWindowSchema),
    async (context) => {
      await this.routineService.saveWindow(context.req.valid("json"));
      return context.body(null, 204);
    },
  );

  readonly runNow = factory.createHandlers(async (context) =>
    context.json(await this.routineService.runNow(), 200),
  );
}
