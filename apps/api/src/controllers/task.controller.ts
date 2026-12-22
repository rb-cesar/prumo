import {
  createTaskRequestSchema,
  taskAddressSchema,
  taskPlacementRequestSchema,
  taskStageRequestSchema,
} from "@prumo/shared/schemas/task.schema";
import { createFactory } from "hono/factory";
import { validateRequest } from "../middlewares/validation.middleware.ts";
import type { TaskService } from "../services/task.service.ts";
import type { TaskStageChangeService } from "../services/task-stage-change.service.ts";

const factory = createFactory();

/** O que o app pede sobre tarefas. */
export class TaskController {
  private readonly taskService: TaskService;
  private readonly taskStageChangeService: TaskStageChangeService;

  constructor(taskService: TaskService, taskStageChangeService: TaskStageChangeService) {
    this.taskService = taskService;
    this.taskStageChangeService = taskStageChangeService;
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

  readonly readCompletion = factory.createHandlers(
    validateRequest("param", taskAddressSchema),
    async (context) => {
      const { taskId } = context.req.valid("param");
      return context.json(await this.taskStageChangeService.completionOf(taskId), 200);
    },
  );

  readonly changeStage = factory.createHandlers(
    validateRequest("param", taskAddressSchema),
    validateRequest("json", taskStageRequestSchema),
    async (context) => {
      const { taskId } = context.req.valid("param");
      await this.taskStageChangeService.change(taskId, context.req.valid("json"));
      return context.body(null, 204);
    },
  );

  readonly place = factory.createHandlers(
    validateRequest("param", taskAddressSchema),
    validateRequest("json", taskPlacementRequestSchema),
    async (context) => {
      const { taskId } = context.req.valid("param");
      await this.taskService.place(taskId, context.req.valid("json").placement);
      return context.body(null, 204);
    },
  );

  readonly remove = factory.createHandlers(
    validateRequest("param", taskAddressSchema),
    async (context) => {
      await this.taskService.remove(context.req.valid("param").taskId);
      return context.body(null, 204);
    },
  );
}
