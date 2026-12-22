/*
 * O que as telas pedem sobre milestones (ADR 0010): o quadro já calculado e o que se faz com um deles.
 */

import { useQuery } from "@tanstack/react-query";
import { SystemClock } from "../infra/system-clock";
import type { MilestoneRefusal } from "../schemas/milestone.schema";
import {
  type MilestoneEdit,
  type MilestoneRequest,
  MilestoneService,
} from "../services/milestone.service";
import { MilestoneBoardService } from "../services/milestone-board.service";
import { useWriteController } from "./_controller.base";
import { taskKeys, tasksQuery } from "./task.controller";

export type {
  MilestoneBoard,
  MilestoneDetail,
  MilestoneMoney,
  MilestoneSummary,
} from "../services/milestone-board.service";

const milestoneService = new MilestoneService();
const milestoneBoardService = new MilestoneBoardService();
const clock = new SystemClock();

export const milestoneKeys = { all: ["milestones"] as const };

export function useMilestoneController() {
  const write = useWriteController();
  const milestonesQuery = useQuery({
    queryKey: milestoneKeys.all,
    queryFn: () => milestoneService.list(),
  });
  const tasks = useQuery(tasksQuery());

  const isPending = milestonesQuery.isPending || tasks.isPending;
  const isError = milestonesQuery.isError || tasks.isError;
  const milestones = milestonesQuery.data ?? [];

  return {
    status: isPending ? "loading" : isError ? "error" : "ready",
    today: clock.today(),
    milestones,
    board: milestoneBoardService.boardOf(milestones, tasks.data ?? []),
    /** `null` se o milestone não existe ou ainda não carregou. */
    detailOf: (milestoneId: string) =>
      milestoneBoardService.detailOf(milestones, tasks.data ?? [], milestoneId, clock.today()),
    create: (request: MilestoneRequest) =>
      write<MilestoneRefusal>(() => milestoneService.create(request), milestoneKeys.all),
    edit: (milestoneId: string, edit: MilestoneEdit) =>
      write<MilestoneRefusal>(() => milestoneService.edit(milestoneId, edit), milestoneKeys.all),
    close: (milestoneId: string) =>
      write<MilestoneRefusal>(() => milestoneService.close(milestoneId), milestoneKeys.all),
    reopen: (milestoneId: string) =>
      write<MilestoneRefusal>(() => milestoneService.reopen(milestoneId), milestoneKeys.all),
    /** As tarefas dele ficam, soltas. */
    remove: (milestoneId: string) =>
      write<MilestoneRefusal>(
        () => milestoneService.remove(milestoneId),
        milestoneKeys.all,
        taskKeys.all,
      ),
  } as const;
}
