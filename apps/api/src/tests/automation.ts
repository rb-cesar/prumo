import { WorkerScriptSandbox } from "../infra/script-sandbox/worker-script-sandbox.ts";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository.ts";
import { InMemoryFlowRepository } from "../repositories/flow.repository.ts";
import { InMemoryFlowNoticeRepository } from "../repositories/flow-notice.repository.ts";
import { InMemoryFlowRunRepository } from "../repositories/flow-run.repository.ts";
import { InMemoryMilestoneRepository } from "../repositories/milestone.repository.ts";
import { InMemoryTaskRepository } from "../repositories/task.repository.ts";
import { AutomationService } from "../services/automation.service.ts";
import { FlowNoticeService } from "../services/flow-notice.service.ts";
import { FlowTaskService } from "../services/flow-task.service.ts";
import { TaskService } from "../services/task.service.ts";
import { TaskListService } from "../services/task-list.service.ts";
import { FixedClock } from "./fixed-clock.ts";

/** A automação inteira, com tudo na memória. */
export function createTestAutomation() {
  const clock = new FixedClock("2026-12-22");
  const taskRepository = new InMemoryTaskRepository();
  const milestoneRepository = new InMemoryMilestoneRepository();
  const flowRepository = new InMemoryFlowRepository();
  const flowRunRepository = new InMemoryFlowRunRepository();
  const flowNoticeRepository = new InMemoryFlowNoticeRepository();
  const taskService = new TaskService(
    taskRepository,
    milestoneRepository,
    new InMemoryEnvelopeRepository([]),
    new TaskListService(),
    clock,
  );
  const automation = new AutomationService({
    flowRepository,
    flowRunRepository,
    taskRepository,
    flowTaskService: new FlowTaskService(taskService, taskRepository, milestoneRepository, clock),
    notices: new FlowNoticeService(flowNoticeRepository),
    scripts: new WorkerScriptSandbox(),
    clock,
  });
  return {
    automation,
    taskService,
    taskRepository,
    milestoneRepository,
    flowRepository,
    flowRunRepository,
    flowNoticeRepository,
  };
}
