/* O que espera o ok, como o cartão escreve. */

import type { RecordedRun } from "@prumo/shared/schemas/flow.schema";
import { entryOf } from "@/app/shared/flows/catalog";

export type Approval = { key: string; flowName: string; actions: string; stepIds: string[] };

function toApproval({ run, steps }: RecordedRun): Approval {
  const waiting = steps.filter(({ step }) => step.status === "needs-approval");
  return {
    key: run.id,
    flowName: run.flowName,
    actions: waiting.map(({ node }) => entryOf(node)?.title ?? "Um passo").join(", "),
    stepIds: waiting.map(({ step }) => step.id),
  };
}

export const approvalsMapper = {
  toViews: (runs: RecordedRun[]) =>
    runs.map(toApproval).filter((approval) => approval.stepIds.length > 0),
};
