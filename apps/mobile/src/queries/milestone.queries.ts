/*
 * O que as telas pedem à API sobre milestones. O andamento e o dinheiro vêm somados.
 */

import {
  createMilestoneRequestSchema,
  type EditMilestoneRequest,
  editMilestoneRequestSchema,
  type MilestoneRefusal,
  type MilestoneStatus,
} from "@prumo/shared/schemas/milestone.schema";
import { useQuery } from "@tanstack/react-query";
import type { z } from "zod";
import { localToday } from "../helpers/local-today";
import { parseWith } from "../helpers/parse-with";
import { apiClient } from "../infra/api-client";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";
import { taskKeys } from "./task.queries";

export const milestoneKeys = { all: ["milestones"] as const };

export function useMilestoneQueries() {
  const { write, isWriting } = useWriteQueries();
  const query = useQuery({
    queryKey: milestoneKeys.all,
    queryFn: async () => (await apiClient.milestones.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });
  const milestones = query.data?.milestones ?? [];
  const writeMilestone = (work: () => Promise<unknown>) =>
    write<MilestoneRefusal>(work, milestoneKeys.all);
  const changeStatus = (milestoneId: string, status: MilestoneStatus) =>
    writeMilestone(() =>
      apiClient.milestones[":milestoneId"].status.$put({
        param: { milestoneId },
        json: { status },
      }),
    );

  return {
    status: statusOf(query),
    today: query.data?.today ?? localToday(),
    /** Os abertos por prazo; depois os fechados. */
    milestones,
    open: milestones.filter((milestone) => milestone.closedDate === null),
    closed: milestones.filter((milestone) => milestone.closedDate !== null),
    looseOpenCount: query.data?.looseOpenCount ?? 0,
    /** `null` se o milestone não existe ou ainda não carregou. */
    detailOf: (milestoneId: string) =>
      milestones.find((milestone) => milestone.id === milestoneId) ?? null,
    isWriting,
    create: (request: z.input<typeof createMilestoneRequestSchema>) =>
      writeMilestone(() =>
        apiClient.milestones.$post({ json: parseWith(createMilestoneRequestSchema, request) }),
      ),
    edit: (milestoneId: string, request: EditMilestoneRequest) =>
      writeMilestone(() =>
        apiClient.milestones[":milestoneId"].$patch({
          param: { milestoneId },
          json: parseWith(editMilestoneRequestSchema, request),
        }),
      ),
    close: (milestoneId: string) => changeStatus(milestoneId, "closed"),
    reopen: (milestoneId: string) => changeStatus(milestoneId, "open"),
    /** As tarefas dele ficam, soltas. */
    remove: (milestoneId: string) =>
      write<MilestoneRefusal>(
        () => apiClient.milestones[":milestoneId"].$delete({ param: { milestoneId } }),
        milestoneKeys.all,
        taskKeys.all,
      ),
  };
}
