import type { ListedFlowMilestone, MilestoneActions } from "trama-engine";
import { NotFoundError } from "../helpers/application-error.ts";
import { stableId } from "../helpers/stable-id.ts";
import type { MilestoneService } from "./milestone.service.ts";

/** A ponte entre os milestones e a Trama Engine: faz com eles o que um fluxo pede. */
export class FlowMilestoneService implements MilestoneActions {
  private readonly milestoneService: MilestoneService;

  constructor(milestoneService: MilestoneService) {
    this.milestoneService = milestoneService;
  }

  async list(situation: "open" | "closed" | "all"): Promise<ListedFlowMilestone[]> {
    const { milestones } = await this.milestoneService.list();
    return milestones
      .map((milestone) => ({
        id: milestone.id,
        titulo: milestone.title,
        prazo: milestone.dueDate,
        situacao: milestone.closedDate === null ? "aberta" : "concluída",
        tarefas: milestone.taskCount,
        concluidas: milestone.closedCount,
      }))
      .filter(
        ({ situacao }) => situation === "all" || (situacao === "aberta") === (situation === "open"),
      );
  }

  create({ id, title, dueDate }: Parameters<MilestoneActions["create"]>[0]): Promise<void> {
    return this.milestoneService.create({ id: stableId(id), title, dueDate }, "flow");
  }

  change(milestoneId: string, { title, dueDate }: Parameters<MilestoneActions["change"]>[1]) {
    const request = {
      ...(title === null ? {} : { title }),
      ...(dueDate === null ? {} : { dueDate }),
    };
    return this.unlessMissing(() => this.milestoneService.edit(milestoneId, request, "flow"));
  }

  setClosed(milestoneId: string, isClosed: boolean): Promise<boolean> {
    const status = isClosed ? "closed" : "open";
    return this.unlessMissing(() =>
      this.milestoneService.changeStatus(milestoneId, status, "flow"),
    );
  }

  remove(milestoneId: string): Promise<void> {
    return this.milestoneService.remove(milestoneId, "flow");
  }

  private async unlessMissing(change: () => Promise<void>): Promise<boolean> {
    try {
      await change();
      return true;
    } catch (error) {
      if (error instanceof NotFoundError) return false;
      throw error;
    }
  }
}
