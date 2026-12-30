import { profileSchema } from "@prumo/shared/schemas/profile.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { ProfileService } from "../services/profile.service.ts";

const factory = createFactory();

export class ProfileController {
  private readonly profileService: ProfileService;

  constructor(profileService: ProfileService) {
    this.profileService = profileService;
  }

  readonly show = factory.createHandlers(async (context) =>
    context.json(await this.profileService.read(), 200),
  );

  readonly save = factory.createHandlers(
    validateRequest("json", profileSchema),
    async (context) => {
      await this.profileService.save(context.req.valid("json"));
      return context.body(null, 204);
    },
  );
}
