/* Os blocos que existem. Para criar um: um arquivo em `blocks/` e uma linha aqui. */

import { changeDueDateBlock } from "./blocks/change-due-date.block.ts";
import { conditionBlock } from "./blocks/condition.block.ts";
import { createTaskBlock } from "./blocks/create-task.block.ts";
import { dailyBlock } from "./blocks/daily.block.ts";
import { notifyBlock } from "./blocks/notify.block.ts";
import { scriptBlock } from "./blocks/script.block.ts";
import { taskClosedBlock } from "./blocks/task-closed.block.ts";
import { taskCreatedBlock } from "./blocks/task-created.block.ts";
import { waitBlock } from "./blocks/wait.block.ts";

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
