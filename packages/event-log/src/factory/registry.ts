/** A lista dos especialistas. Evento novo: um arquivo em `events/` e uma linha aqui. */

import { milestoneClosed } from "../events/milestone/milestone-closed.event.ts";
import { milestoneCreated } from "../events/milestone/milestone-created.event.ts";
import { milestoneEdited } from "../events/milestone/milestone-edited.event.ts";
import { milestoneRemoved } from "../events/milestone/milestone-removed.event.ts";
import { milestoneReopened } from "../events/milestone/milestone-reopened.event.ts";
import { taskAmountChanged } from "../events/task/task-amount-changed.event.ts";
import { taskClosed } from "../events/task/task-closed.event.ts";
import { taskCreated } from "../events/task/task-created.event.ts";
import { taskDueDateChanged } from "../events/task/task-due-date-changed.event.ts";
import { taskEdited } from "../events/task/task-edited.event.ts";
import { taskRemoved } from "../events/task/task-removed.event.ts";
import { taskReopened } from "../events/task/task-reopened.event.ts";

export const eventDefinitions = [
  taskCreated,
  taskClosed,
  taskReopened,
  taskDueDateChanged,
  taskAmountChanged,
  taskEdited,
  taskRemoved,
  milestoneCreated,
  milestoneClosed,
  milestoneReopened,
  milestoneEdited,
  milestoneRemoved,
] as const;
