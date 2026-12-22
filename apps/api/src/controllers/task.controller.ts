import {
  createTaskRequestSchema,
  editTaskRequestSchema,
  taskAddressSchema,
  taskStatusRequestSchema,
} from "@prumo/shared/schemas/task.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { TaskService } from "../services/task.service.ts";

const factory = createFactory();

export class TaskController {
  private readonly taskService: TaskService;

  constructor(taskService: TaskService) {
    this.taskService = taskService;
  }

  readonly list = factory.createHandlers(async (context) =>
    context.json(await this.taskService.list(), 200),
  );

  readonly create = factory.createHandlers(
    validateRequest("json", createTaskRequestSchema),
    async (context) => {
      await this.taskService.create(context.req.valid("json"));
      return context.body(null, 201);
    },
  );

  readonly edit = factory.createHandlers(
    validateRequest("param", taskAddressSchema),
    validateRequest("json", editTaskRequestSchema),
    async (context) => {
      const { taskId } = context.req.valid("param");
      await this.taskService.edit(taskId, context.req.valid("json"));
      return context.body(null, 204);
    },
  );

  readonly changeStatus = factory.createHandlers(
    validateRequest("param", taskAddressSchema),
    validateRequest("json", taskStatusRequestSchema),
    async (context) => {
      const { taskId } = context.req.valid("param");
      await this.taskService.changeStatus(taskId, context.req.valid("json").status);
      return context.body(null, 204);
    },
  );

  readonly listEvents = factory.createHandlers(
    validateRequest("param", taskAddressSchema),
    async (context) =>
      context.json(await this.taskService.events(context.req.valid("param").taskId), 200),
  );

  readonly remove = factory.createHandlers(
    validateRequest("param", taskAddressSchema),
    async (context) => {
      await this.taskService.remove(context.req.valid("param").taskId);
      return context.body(null, 204);
    },
  );
}
