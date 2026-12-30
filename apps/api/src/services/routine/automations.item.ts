import type { AutomationService } from "../automation.service.ts";
import type { RoutineFindings, RoutineItem } from "../routine.service.ts";

/** Os fluxos que se repetem: os de horário, os de prazo e os que olham um serviço de fora. */
export class AutomationsItem implements RoutineItem {
  readonly name = "automations";
  private readonly automationService: AutomationService;

  constructor(automationService: AutomationService) {
    this.automationService = automationService;
  }

  async run(): Promise<RoutineFindings> {
    await this.automationService.catchUp();
    return {};
  }
}
