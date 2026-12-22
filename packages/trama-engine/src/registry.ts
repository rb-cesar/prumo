/* Os blocos que existem. Para criar um: um arquivo em `blocks/` e uma linha aqui. */

import { changeDueDateBlock } from "./blocks/change-due-date.block";
import { conditionBlock } from "./blocks/condition.block";
import { createTaskBlock } from "./blocks/create-task.block";
import { dailyBlock } from "./blocks/daily.block";
import { notifyBlock } from "./blocks/notify.block";
import { scriptBlock } from "./blocks/script.block";
import { taskClosedBlock } from "./blocks/task-closed.block";
import { taskCreatedBlock } from "./blocks/task-created.block";
import { waitBlock } from "./blocks/wait.block";

export const BLOCKS = [
  taskCreatedBlock,
  taskClosedBlock,
  dailyBlock,
  conditionBlock,
  waitBlock,
  scriptBlock,
  createTaskBlock,
  changeDueDateBlock,
  notifyBlock,
] as const;

export type FlowBlockDefinition = (typeof BLOCKS)[number];
